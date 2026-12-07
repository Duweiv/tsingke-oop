/* Markdown 资料 / 题目导入 —— 纯前端实现
 *
 * 设计要点：
 * 1. 不新增后端、不发任何网络请求；文件内容只保存在本模块的内存数组里，
 *    刷新页面即消失（页面内也有明确提示）。
 * 2. 渲染完全复用站内既有能力：
 *    - Markdown → HTML 用 window.Rich.md（marked + DOMPurify，见 assets/rich.js）
 *    - 公式用 window.Rich.math（KaTeX）
 *    - 代码高亮用 window.Prism
 *    - 题目并入题库后由 assets/app.js 原有的答题/统计/导出逻辑接管
 * 3. 只通过 window.Library.setExtra 与 window.__OOPBank.add / remove 两个钩子
 *    接入原有页面，不改动原有渲染流程。
 */
(function () {
  'use strict';

  var MAX_BYTES = 4 * 1024 * 1024;   /* 单文件上限，避免内存占用过大 */
  var MAX_ITEMS = 30;
  var MAX_WORDS = 300000;

  var state = {
    seq: 0,
    qseq: 0,
    items: [],
    pending: [],
    mergeTimer: null,
    mergeTries: 0
  };
  var readerItem = null;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  /* ---------------- 与资料库的桥接 ---------------- */
  var libTries = 0;
  function pushLibrary() {
    if (window.Library && window.Library.setExtra) {
      window.Library.setExtra(libraryItems());
      updateTab();
      return;
    }
    /* library.js 的清单是异步加载的，等它就绪后再注入 */
    if (libTries++ < 80) setTimeout(pushLibrary, 120);
  }

  function libraryItems() {
    return state.items.map(function (it) {
      return {
        id: it.id,
        category: 'imported',
        type: 'markdown',
        title: it.title,
        desc: it.desc || '本地导入的 Markdown 资料',
        sourceName: it.sourceName,
        size: it.size,
        words: it.words,
        questionCount: it.questionCount,
        practicePart: it.practicePart
      };
    });
  }

  function updateTab() {
    var tab = $('.lib-tab[data-cat="imported"]');
    if (!tab) return;
    var n = state.items.length;
    tab.textContent = n ? '导入资料 (' + n + ')' : '导入资料';
  }

  /* ---------------- 与题库的桥接 ---------------- */
  function mergeQuestions(questions) {
    if (!questions || !questions.length) return 0;
    var bank = window.__OOPBank;
    if (bank && bank.ready && bank.ready()) return bank.add(questions);
    state.pending = state.pending.concat(questions);
    if (state.mergeTimer) return 0;
    state.mergeTries = 0;
    state.mergeTimer = setInterval(function () {
      var b = window.__OOPBank;
      if (b && b.ready && b.ready()) {
        clearInterval(state.mergeTimer);
        state.mergeTimer = null;
        var batch = state.pending;
        state.pending = [];
        b.add(batch);
      } else if (++state.mergeTries > 120) {
        clearInterval(state.mergeTimer);
        state.mergeTimer = null;
      }
    }, 250);
    return 0;
  }

  /* ---------------- 文件读取 ---------------- */
  function readText(file) {
    return new Promise(function (resolve, reject) {
      if (file && typeof file.text === 'function') {
        file.text().then(resolve, reject);
        return;
      }
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result == null ? '' : fr.result)); };
      fr.onerror = function () { reject(fr.error || new Error('读取失败')); };
      fr.readAsText(file, 'utf-8');
    });
  }

  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  /* ---------------- 导入 ---------------- */
  function ingest(name, text, size) {
    var parser = window.MDParser;
    if (!parser) return null;
    var parsed = parser.parseDocument(text, name);
    var questions = parsed.questions.map(function (q) {
      q.id = 'imp-q' + (++state.qseq);
      return q;
    });
    var item = {
      id: 'md-' + (++state.seq),
      sourceName: name,
      title: parsed.title || name.replace(/\.(md|markdown|txt)$/i, ''),
      desc: parsed.summary || '本地导入的 Markdown 资料',
      text: text,
      size: size == null ? text.length : size,
      words: parsed.stats.words,
      questionCount: questions.length,
      practicePart: questions.length ? questions[0].part : '',
      questionIds: questions.map(function (q) { return q.id; }),
      warnings: parsed.warnings,
      addedAt: Date.now()
    };
    state.items.push(item);
    var added = mergeQuestions(questions);
    item.addedToBank = added;
    return item;
  }

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(Boolean);
    if (!files.length) return Promise.resolve({ added: 0, skipped: [] });
    if (state.items.length >= MAX_ITEMS) {
      toast('单次会话最多导入 ' + MAX_ITEMS + ' 个文件');
      return Promise.resolve({ added: 0, skipped: [] });
    }
    var chain = Promise.resolve();
    var added = 0, skipped = [], questions = 0, warnings = 0;

    files.forEach(function (f) {
      chain = chain.then(function () {
        var isMd = /\.(md|markdown|txt)$/i.test(f.name) || f.type === 'text/markdown' || f.type === 'text/plain';
        if (!isMd) { skipped.push(f.name + '（仅支持 .md / .markdown / .txt）'); return; }
        if (f.size > MAX_BYTES) { skipped.push(f.name + '（超过 4 MB）'); return; }
        if (state.items.length >= MAX_ITEMS) { skipped.push(f.name + '（已达上限）'); return; }
        return readText(f).then(function (text) {
          if (!text || !text.trim()) { skipped.push(f.name + '（文件为空）'); return; }
          if (window.MDParser && MDParser.countWords(text) > MAX_WORDS) {
            skipped.push(f.name + '（内容过长）');
            return;
          }
          var item = ingest(f.name, text, f.size);
          if (!item) { skipped.push(f.name + '（解析器未就绪）'); return; }
          added++;
          questions += item.questionCount;
          warnings += item.warnings.length;
        }).catch(function () { skipped.push(f.name + '（读取失败）'); });
      });
    });

    return chain.then(function () {
      renderPanel();
      pushLibrary();
      if (added) {
        updateTab();
        gotoImported();
        var msg = '已导入 ' + added + ' 个文件';
        if (questions) msg += ' · 新增 ' + questions + ' 道题';
        if (warnings) msg += ' · ' + warnings + ' 条格式提示';
        toast(msg);
        if (skipped.length) setTimeout(function () { toast('跳过：' + skipped.join('、')); }, 2600);
      } else if (skipped.length) {
        toast('导入失败：' + skipped[0]);
      }
      return { added: added, skipped: skipped, questions: questions, warnings: warnings };
    });
  }

  function gotoImported() {
    if (window.Library && window.Library.setCategory) window.Library.setCategory('imported');
    setTimeout(function () {
      var sec = $('.lib-sec[data-cat="imported"]');
      if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 160);
  }

  function removeItem(id) {
    var item = findItem(id);
    if (!item) return;
    state.items = state.items.filter(function (it) { return it !== item; });
    if (window.__OOPBank && window.__OOPBank.remove && item.questionIds && item.questionIds.length) {
      window.__OOPBank.remove(item.questionIds);
    }
    if (readerItem === item) closeReader();
    renderPanel();
    pushLibrary();
    toast('已移除「' + item.title + '」');
  }

  function clearAll() {
    if (!state.items.length) return;
    var ids = [];
    state.items.forEach(function (it) { ids = ids.concat(it.questionIds || []); });
    var n = state.items.length;
    state.items = [];
    if (window.__OOPBank && window.__OOPBank.remove && ids.length) window.__OOPBank.remove(ids);
    if (readerItem) closeReader();
    renderPanel();
    pushLibrary();
    toast('已清空 ' + n + ' 个导入文件');
  }

  /* ---------------- 导入面板 ---------------- */
  function renderPanel() {
    var listEl = $('#impList');
    var clearBtn = $('#impClear');
    if (!listEl) return;
    listEl.innerHTML = state.items.map(function (it) {
      var quiz = it.questionCount > 0;
      var meta = [fmtSize(it.size), it.words + ' 字'];
      if (quiz) meta.splice(1, 0, it.questionCount + ' 道题');
      return '<li class="imp-item" data-id="' + it.id + '">' +
        '<span class="imp-tag' + (quiz ? ' quiz' : '') + '">' + (quiz ? '题库' : '资料') + '</span>' +
        '<span class="imp-name" title="' + esc(it.sourceName) + '">' + esc(it.title) + '</span>' +
        '<span class="imp-meta">' + esc(meta.join(' · ')) + '</span>' +
        '<span class="imp-spacer"></span>' +
        '<button class="mini-btn" data-act="open">阅读</button>' +
        (it.practicePart ? '<button class="mini-btn" data-act="practice">练习</button>' : '') +
        '<button class="mini-btn" data-act="remove">移除</button>' +
        '</li>';
    }).join('');
    if (clearBtn) clearBtn.hidden = !state.items.length;
    updateTab();
  }

  /* ---------------- Markdown 阅读器 ---------------- */
  function openReader(target) {
    var item = typeof target === 'string' ? findItem(target) : target;
    /* 资料库卡片传进来的是轻量对象（不含正文），按 id 回查内存中的完整资料 */
    if (item && item.id && !item.text) item = findItem(item.id) || item;
    if (!item) return;
    if (!item.text) { toast('该资料正文已释放，请重新导入文件'); return; }
    var modal = $('#mdReader');
    if (!modal) return;
    readerItem = item;

    $('#mdTitle').textContent = item.title;
    $('#mdMeta').textContent = item.sourceName + ' · ' + fmtSize(item.size) +
      (item.questionCount ? ' · 含 ' + item.questionCount + ' 道题' : '');

    var docEl = $('#mdDoc');
    /* 核心：复用站内 Markdown 渲染管线（marked + DOMPurify + KaTeX） */
    var source = window.MDParser && window.MDParser.normalizeMath
      ? window.MDParser.normalizeMath(item.text)
      : item.text;
    docEl.innerHTML = window.Rich
      ? window.Rich.md(source)
      : '<pre>' + esc(item.text) + '</pre>';

    buildToc(docEl);
    if (window.Rich && window.Rich.math) window.Rich.math(docEl);
    if (window.Prism && window.Prism.highlightAllUnder) window.Prism.highlightAllUnder(docEl);

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var scroll = $('#mdScroll');
    if (scroll) scroll.scrollTop = 0;
  }

  function buildToc(docEl) {
    var toc = $('#mdToc');
    if (!toc) return;
    var heads = $$('h1, h2, h3', docEl);
    if (heads.length < 2) {
      toc.innerHTML = '<div class="md-toc-head">目录</div><p class="md-empty">本资料没有小节标题</p>';
      return;
    }
    toc.innerHTML = '<div class="md-toc-head">目录</div>' + heads.map(function (h, i) {
      if (!h.id) h.id = 'md-head-' + i;
      return '<a href="#' + h.id + '" data-target="' + h.id + '" class="' +
        (h.tagName === 'H3' ? 'lv3' : '') + '">' + esc(h.textContent) + '</a>';
    }).join('');
  }

  function closeReader() {
    var modal = $('#mdReader');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    readerItem = null;
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    var zone = $('#impZone');
    if (!zone) return;

    var input = $('#impFile');
    var pick = $('#impPick');
    var pickTop = $('#impPickTop');
    var drop = $('#impDrop');
    var clearBtn = $('#impClear');
    var list = $('#impList');

    function choose() { if (input) input.click(); }
    if (pick) pick.addEventListener('click', choose);
    if (pickTop) pickTop.addEventListener('click', choose);
    if (drop) drop.addEventListener('click', choose);

    if (input) input.addEventListener('change', function () {
      addFiles(input.files);
      input.value = '';
    });

    if (drop) {
      ['dragenter', 'dragover'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) {
          e.preventDefault();
          e.stopPropagation();
          drop.classList.add('is-over');
        });
      });
      ['dragleave', 'dragend'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) {
          e.preventDefault();
          drop.classList.remove('is-over');
        });
      });
      drop.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.remove('is-over');
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    }

    /* 拖到页面其他位置时不要触发浏览器默认的「打开文件」 */
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    if (clearBtn) clearBtn.addEventListener('click', clearAll);

    if (list) list.addEventListener('click', function (e) {
      var li = e.target.closest ? e.target.closest('.imp-item') : null;
      if (!li) return;
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = li.dataset.id;
      var act = btn.dataset.act;
      if (act === 'open') openReader(id);
      else if (act === 'remove') removeItem(id);
      else if (act === 'practice') {
        var item = findItem(id);
        if (!item || !item.practicePart) return;
        if (window.SPA) window.SPA.navigate('#practice/' + item.practicePart);
        else location.hash = '#practice/' + item.practicePart;
      }
    });

    /* 阅读器 */
    var modal = $('#mdReader');
    if (modal) {
      modal.addEventListener('click', function (e) { if (e.target === modal) closeReader(); });
      var close = $('#mdClose');
      if (close) close.addEventListener('click', closeReader);
      var toc = $('#mdToc');
      if (toc) toc.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a[data-target]') : null;
        if (!a) return;
        e.preventDefault();
        var t = document.getElementById(a.dataset.target);
        if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var m = $('#mdReader');
      if (m && !m.hidden) closeReader();
    });
  }

  /* ---------------- 对外接口（便于自动化验证） ---------------- */
  window.MDReader = { open: openReader, close: closeReader };
  window.MDImport = {
    addFiles: addFiles,
    addText: function (name, text) {
      var item = ingest(name || '导入.md', String(text || ''), String(text || '').length);
      renderPanel();
      pushLibrary();
      return item;
    },
    items: function () { return state.items.slice(); },
    remove: removeItem,
    clear: clearAll,
    bankTotal: function () {
      return window.__OOPBank && window.__OOPBank.total ? window.__OOPBank.total() : 0;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  renderPanel();
})();