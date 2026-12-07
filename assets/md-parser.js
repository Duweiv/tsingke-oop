/* Markdown 资料 / 题库解析器
 *
 * 纯函数、零依赖、不接触 DOM，浏览器与 Node 均可加载：
 *   浏览器：<script src="assets/md-parser.js"></script> → window.MDParser
 *   Node  ：const MDParser = require('./assets/md-parser.js')
 *
 * 支持的题目格式（详见 docs/导入格式说明.md 与 samples/）：
 *   ### 1. 题干…
 *   - 类型：choice | 单选题 / 填空题 / 判断题 / 程序设计题
 *   - 难度：1~3 或 ★★
 *   - 知识点：构造函数
 *   - A. 选项（选择题）
 *   - 答案：B
 *   - 解析：……
 *   - 拓展：……
 *   ```cpp  （答案/解析之后的代码块 → 参考实现；之前的 → 题目给定代码）
 *   ```
 * 也支持 ## 一级分区标题（如「## 单选题」）自动带入题型。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.MDParser = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var TYPES = ['choice', 'fill', 'tf', 'program'];
  var TYPE_NAMES = { choice: '单选题', fill: '填空题', tf: '判断题', program: '程序设计题' };
  var TYPE_ORDER = [
    [/程序设计|编程题|综合设计|算法设计|program/i, 'program'],
    [/单选|选择|choice/i, 'choice'],
    [/填空|fill/i, 'fill'],
    [/判断|正误|对错|true|false|\btf\b/i, 'tf']
  ];

  var HEAD_RE = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
  var BOLD_NUM_RE = /^\s{0,3}(?:\*\*|__)\s*((?:Q|q|第)?\s*\d+)\s*(?:题)?\s*[.、．:：)）]\s*(.+?)\s*(?:\*\*|__)\s*$/;
  var FIELD_RE = /^\s{0,3}(?:[-*+]\s+)?(?:\*\*|__)?\s*(类型|题型|难度|知识点|答案|参考答案|正确答案|解析|答案解析|拓展|扩展|提示|思路提示|选项)\s*(?:\*\*|__)?\s*[:：]\s*(.*)$/;
  var OPT_RE = /^\s{0,3}(?:[-*+]\s+)?(?:[（(])?(?:\*\*)?([A-H])(?:\*\*)?(?:[）)])?(?![\w])\s*[.、．:：]?\s*(.+?)\s*$/;
  var FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([A-Za-z0-9+#._-]*)\s*$/;
  var SUBHEAD_RE = /^(解析|答案解析|参考答案|参考代码|思路|提示|说明|代码)/;

  var TF_TRUE = /^(对|正确|是|真|√|✓|true|t|yes|y|1)$/i;
  var TF_FALSE = /^(错|错误|否|假|×|✗|x|false|f|no|n|0)$/i;

  /* ---------------- 小工具 ---------------- */
  function detectType(label) {
    if (!label) return null;
    var s = String(label);
    for (var i = 0; i < TYPE_ORDER.length; i++) {
      if (TYPE_ORDER[i][0].test(s)) return TYPE_ORDER[i][1];
    }
    return null;
  }

  function parseTf(raw) {
    var s = String(raw == null ? '' : raw).trim().replace(/[。．.！!，,、\s]/g, '');
    if (!s) return null;
    if (TF_TRUE.test(s)) return true;
    if (TF_FALSE.test(s)) return false;
    return null;
  }

  function parseDifficulty(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return 2;
    var stars = s.match(/★/g);
    if (stars && stars.length) return Math.min(3, Math.max(1, stars.length));
    var m = s.match(/[1-3]/);
    if (m) return +m[0];
    if (/基础|简单|容易|入门/.test(s)) return 1;
    if (/挑战|困难|较难|难题/.test(s)) return 3;
    return 2;
  }

  function normKey(k) {
    if (/^(类型|题型)$/.test(k)) return '类型';
    if (/^难度$/.test(k)) return '难度';
    if (/^知识点$/.test(k)) return '知识点';
    if (/^(答案|参考答案|正确答案)$/.test(k)) return '答案';
    if (/^(解析|答案解析)$/.test(k)) return '解析';
    if (/^(拓展|扩展)$/.test(k)) return '拓展';
    if (/^(提示|思路提示)$/.test(k)) return '提示';
    return '选项';
  }

  function stripNumber(s) {
    return String(s == null ? '' : s)
      .replace(/^\s*(?:\*\*|__)\s*/, '')
      .replace(/\s*(?:\*\*|__)\s*$/, '')
      .replace(/^\s*(?:Q|q|第)?\s*\d+\s*(?:题)?\s*[.、．:：)）]\s*/, '')
      .trim();
  }

  function pickLetter(raw, options) {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return '';
    var m = v.match(/(?:^|[^A-Za-z])([A-Ha-h])(?![A-Za-z])/);
    if (m) return m[1].toUpperCase();
    var plain = v.replace(/[\s。．.、，,：:]+/g, '').toLowerCase();
    for (var i = 0; i < options.length; i++) {
      if (plain && plain === String(options[i]).replace(/[\s。．.、，,：:]+/g, '').toLowerCase()) {
        return 'ABCDEFGH'.charAt(i);
      }
    }
    return '';
  }

  function splitAnswers(raw, blanks) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return [];
    var parts;
    if (s.indexOf('|') >= 0) parts = s.split('|');
    else if (blanks > 1) {
      parts = s.split(/\s*(?:；|;|、)\s*/);
      if (parts.length < blanks) parts = s.split(/\s*[，,]\s*/);
    } else parts = [s];
    return parts.map(function (p) { return p.trim(); }).filter(function (p) { return p !== ''; });
  }

  /* ---------------- 题目构造 ---------------- */
  function buildQuestion(cur, sectionType, warn) {
    var title = stripNumber(cur.title);
    var body = cur.stemLines.join('\n').trim();
    var stem = title;
    if (body) stem += (stem ? '\n' : '') + body;
    stem = stem.replace(/\n{3,}/g, '\n\n').trim();
    if (!stem) return null;

    var fields = cur.fields;
    var blanks = (stem.match(/\{\{\s*blank\s*\}\}/g) || []).length;
    if (!blanks) {
      var underscores = stem.match(/_{2,}/g);
      if (underscores && underscores.length) {
        stem = stem.replace(/_{2,}/g, '{{blank}}');
        blanks = underscores.length;
      }
    }
    stem = stem.replace(/\{\{\s*blank\s*\}\}/g, '{{blank}}');

    var type = detectType(fields['类型']) || sectionType;
    if (!type) {
      if (cur.opts.length >= 2) type = 'choice';
      else if (parseTf(fields['答案']) !== null) type = 'tf';
      else if (blanks) type = 'fill';
      else type = 'program';
    }
    if (type === 'choice' && cur.opts.length < 2) {
      if (parseTf(fields['答案']) !== null) type = 'tf';
      else if (blanks) type = 'fill';
      else type = 'program';
    }

    var q = {
      type: type,
      part: type,
      stem: stem,
      difficulty: parseDifficulty(fields['难度']),
      knowledge: String(fields['知识点'] || '').trim(),
      explanation: String(fields['解析'] || '').trim(),
      extension: String(fields['拓展'] || '').trim()
    };
    if (!q.knowledge) q.knowledge = '导入题目';

    if (type === 'choice') {
      q.options = cur.opts.map(function (o) { return o.text; });
      var letter = pickLetter(fields['答案'], q.options);
      if (!letter) { warn('选择题缺少可识别的答案，已跳过'); return null; }
      q.answer = letter;
      if (!q.explanation) q.explanation = '正确答案：' + letter;
    } else if (type === 'tf') {
      var tf = parseTf(fields['答案']);
      if (tf === null) { warn('判断题答案需为「对 / 错」，已跳过'); return null; }
      q.answer = tf;
      if (!q.explanation) q.explanation = '正确答案：' + (tf ? '正确' : '错误');
    } else if (type === 'fill') {
      if (!blanks) { warn('填空题缺少 {{blank}} 空位标记，已跳过'); return null; }
      var answers = splitAnswers(fields['答案'], blanks);
      if (!answers.length) { warn('填空题缺少答案，已跳过'); return null; }
      if (answers.length < blanks) {
        warn('填空题答案数量（' + answers.length + '）少于空位数（' + blanks + '），已跳过');
        return null;
      }
      q.answers = answers.slice(0, blanks);
      if (!q.explanation) q.explanation = '参考答案：' + q.answers.join(' / ');
    } else {
      q.hint = String(fields['提示'] || '').trim();
      q.code = renameBlocks(cur.code, '参考实现');
      q.given = renameBlocks(cur.given, '题目代码');
      if (!q.explanation && fields['答案']) q.explanation = String(fields['答案']).trim();
      if (!q.hint) q.hint = '先独立完成本程序，再展开参考实现对照检查。';
    }

    /* 非程序题：题干中的代码块统一走 given，交给 app.js 的 givenHTML 渲染 */
    if (type !== 'program') q.given = renameBlocks(cur.given.concat(cur.code), '题目代码');
    return q;
  }

  function renameBlocks(list, label) {
    return (list || []).map(function (b, i) {
      var lang = b.lang || 'cpp';
      return {
        name: label + (list.length > 1 ? ' ' + (i + 1) : '') + '.' + lang,
        lang: lang,
        content: b.content
      };
    });
  }

  /* ---------------- 主解析 ---------------- */
  function parseDocument(text, fileName) {
    var src = String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var questions = [];
    var warnings = [];
    var file = fileName || '未命名.md';

    function warn(msg) {
      if (warnings.length < 40) warnings.push({ file: file, message: msg });
    }

    var cur = null;
    var sectionType = null;
    var fence = null;

    function flush() {
      if (!cur) return;
      var q = buildQuestion(cur, sectionType, warn);
      if (q) questions.push(q);
      cur = null;
    }

    function start(title) {
      cur = {
        title: title || '',
        stemLines: [],
        fields: {},
        opts: [],
        code: [],
        given: [],
        active: null
      };
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\s+$/, '');

      /* 代码围栏 */
      if (fence) {
        if (FENCE_RE.test(line)) {
          var block = { lang: fence.lang || 'cpp', content: fence.buf.join('\n') };
          if (cur && fence.target === 'code') cur.code.push(block);
          else if (cur) cur.given.push(block);
          fence = null;
        } else {
          fence.buf.push(lines[i]);
        }
        continue;
      }
      var fm = line.match(FENCE_RE);
      if (fm) {
        if (!cur) continue;
        /* 代码块归属：
           - 非程序题：一律作为题干给定代码（app.js 用 given 渲染）
           - 程序题：出现答案/解析/提示等字段之后的代码块视为参考实现，
             紧跟在题干后面的视为题目给定代码 */
        var curType = detectType(cur.fields['类型']) || sectionType;
        var answered = !!(cur.fields['答案'] || cur.fields['解析'] || cur.fields['提示']);
        var hasField = Object.keys(cur.fields).length > 0;
        var target = 'given';
        if (curType === 'program' && (answered || hasField)) target = 'code';
        fence = { lang: fm[2] || 'cpp', buf: [], target: target };
        continue;
      }

      /* 标题 */
      var hm = line.match(HEAD_RE);
      if (hm) {
        var level = hm[1].length;
        var htext = hm[2].trim();
        if (level <= 2) {
          flush();
          var t = detectType(htext);
          if (t) sectionType = t;
          continue;
        }
        /* 三级及以下标题：可能是新题目，也可能是「### 解析」这类小标题 */
        if (cur && SUBHEAD_RE.test(stripNumber(htext)) && !detectType(htext)) {
          cur.active = normKey(stripNumber(htext));
          if (cur.active === '选项') cur.active = null;
          continue;
        }
        flush();
        var t2 = detectType(htext);
        if (t2) sectionType = t2;
        start(htext);
        continue;
      }

      /* 加粗编号行：**1. 题干** */
      var bm = line.match(BOLD_NUM_RE);
      if (bm) {
        flush();
        start(bm[2]);
        continue;
      }

      if (!cur) continue;

      /* 字段行 */
      var fdm = line.match(FIELD_RE);
      if (fdm) {
        var key = normKey(fdm[1]);
        var val = fdm[2].trim();
        if (key === '选项') {
          cur.active = '选项';
        } else {
          cur.fields[key] = cur.fields[key] ? (cur.fields[key] + '\n' + val) : val;
          cur.active = key;
        }
        continue;
      }

      /* 选项行 */
      var om = !cur.fields['选项'] || cur.active === '选项' ? line.match(OPT_RE) : null;
      if (om && om[2]) {
        var letter = om[1].toUpperCase();
        var text = om[2].trim();
        var dup = false;
        for (var k = 0; k < cur.opts.length; k++) if (cur.opts[k].letter === letter) dup = true;
        if (!dup) cur.opts.push({ letter: letter, text: text });
        cur.active = null;
        continue;
      }

      /* 分隔线：已出现答案时视为题目结束 */
      if (/^\s{0,3}([-*_])\s*(?:\1\s*){2,}$/.test(line)) {
        if (cur.fields['答案'] || cur.fields['解析']) flush();
        continue;
      }

      /* 其余内容：并入当前字段或题干 */
      var trimmed = line.trim();
      if (!trimmed) {
        if (cur.active) cur.fields[cur.active] = (cur.fields[cur.active] || '') + '\n';
        else if (cur.stemLines.length) cur.stemLines.push('');
        continue;
      }
      if (cur.active && cur.active !== '选项') {
        cur.fields[cur.active] = (cur.fields[cur.active] ? cur.fields[cur.active] + '\n' : '') + trimmed;
      } else {
        cur.stemLines.push(trimmed);
      }
    }
    flush();

    return {
      title: extractTitle(src) || stripExt(file),
      summary: summary(src),
      questions: questions,
      warnings: warnings,
      stats: {
        lines: lines.length,
        words: countWords(src),
        questions: questions.length,
        byType: countByType(questions)
      }
    };
  }

  /* ---------------- 资料信息 ---------------- */
  function extractTitle(text) {
    var src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var m = src.match(/^\s{0,3}#\s+(.+?)\s*#*\s*$/m);
    if (m) return m[1].trim();
    var m2 = src.match(/^\s{0,3}#{2,}\s+(.+?)\s*#*\s*$/m);
    return m2 ? m2[1].trim() : '';
  }

  function summary(text, limit) {
    var src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var lines = src.split(/\r?\n/);
    var quoted = '';
    for (var i = 0; i < lines.length; i++) {
      var s = lines[i].trim();
      if (!s) continue;
      if (/^#{1,6}\s/.test(s)) continue;
      if (/^(```|~~~)/.test(s)) continue;
      if (/^[-*_]{3,}$/.test(s)) continue;
      if (/^>/.test(s)) {
        /* 引言/提示块：作为兜底摘要，不抢占正文首段 */
        if (!quoted) quoted = cleanLine(s.replace(/^>\s*/, ''), limit);
        continue;
      }
      var out = cleanLine(s, limit);
      if (out) return out;
    }
    return quoted || '';
  }

  function cleanLine(s, limit) {
    var out = String(s || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`>#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!out) return '';
    return out.length > (limit || 80) ? out.slice(0, limit || 80) + '…' : out;
  }

  /* 显示公式整理：marked 的 breaks 选项会把换行转成 <br>，导致 $$…$$ 跨行失效。
   这里把代码块之外的多行 $$…$$ / \[…\] 压成单行，再交给既有 Rich 渲染管线。 */
  function normalizeMath(text) {
    var src = String(text == null ? '' : text);
    var parts = src.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
    return parts.map(function (seg, i) {
      if (i % 2 === 1) return seg;
      return seg
        .replace(/\$\$([\s\S]*?)\$\$/g, function (m, body) {
          return '$$' + String(body).replace(/\s+/g, ' ').trim() + '$$';
        })
        .replace(/\\\[([\s\S]*?)\\\]/g, function (m, body) {
          return '\\[' + String(body).replace(/\s+/g, ' ').trim() + '\\]';
        });
    }).join('');
  }

  function countWords(text) {
    var s = String(text || '');
    var cn = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    var en = (s.match(/[A-Za-z0-9_+#]+/g) || []).length;
    return cn + en;
  }

  function countByType(questions) {
    var out = {};
    TYPES.forEach(function (t) { out[t] = 0; });
    questions.forEach(function (q) { out[q.type] = (out[q.type] || 0) + 1; });
    return out;
  }

  function stripExt(name) {
    return String(name || '未命名').replace(/\.(md|markdown|txt)$/i, '');
  }

  return {
    parseDocument: parseDocument,
    extractTitle: extractTitle,
    summary: summary,
    detectType: detectType,
    parseTf: parseTf,
    parseDifficulty: parseDifficulty,
    splitAnswers: splitAnswers,
    countWords: countWords,
    normalizeMath: normalizeMath,
    TYPE_NAMES: TYPE_NAMES,
    TYPES: TYPES
  };
});