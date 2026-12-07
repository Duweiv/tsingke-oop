/* Markdown 解析器单元测试（零依赖，可直接 node tests/parser.test.js）
   覆盖：四种题型、选项/答案识别、代码块归属、空位标记、异常格式告警。 */
'use strict';

const fs = require('fs');
const path = require('path');
const P = require('../assets/md-parser.js');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected),
    'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
}

const root = path.join(__dirname, '..');

/* ---------- 示例题目文件 ---------- */
console.log('\n[1] samples/示例-练习题.md');
const quiz = P.parseDocument(fs.readFileSync(path.join(root, 'samples/示例-练习题.md'), 'utf8'), '示例-练习题.md');
eq('题量 = 8', quiz.questions.length, 8);
eq('题型分布', quiz.stats.byType, { choice: 3, fill: 2, tf: 2, program: 1 });
eq('无告警', quiz.warnings.length, 0);
ok('标题取自一级标题', quiz.title === '面向对象程序设计 · 导入题目示例', quiz.title);

const choice = quiz.questions[0];
eq('单选题选项数', choice.options.length, 4);
eq('单选题答案', choice.answer, 'B');
eq('单选题难度', choice.difficulty, 1);
eq('单选题知识点', choice.knowledge, '构造函数');
ok('选项不带字母前缀', choice.options[1] === '构造函数在对象创建时自动调用', choice.options[1]);

const fill = quiz.questions[3];
eq('填空题空位数 = 答案数', [fill.answers.length, (fill.stem.match(/\{\{blank\}\}/g) || []).length], [2, 2]);
eq('填空题答案', fill.answers, ['private', 'public']);

const tf = quiz.questions[5];
eq('判断题答案（错 → false）', tf.answer, false);
eq('判断题答案（对 → true）', quiz.questions[6].answer, true);

const prog = quiz.questions[7];
eq('程序题参考实现数', prog.code.length, 1);
eq('程序题给定代码数', prog.given.length, 0);
ok('程序题参考实现命名', prog.code[0].name === '参考实现.cpp', prog.code[0].name);
ok('程序题含提示', prog.hint.length > 0, prog.hint);
ok('程序题解析独立于答案', prog.explanation.indexOf('const') >= 0, prog.explanation.slice(0, 40));

/* ---------- 示例资料文件 ---------- */
console.log('\n[2] samples/示例-课程资料.md');
const doc = P.parseDocument(fs.readFileSync(path.join(root, 'samples/示例-课程资料.md'), 'utf8'), '示例-课程资料.md');
eq('资料不含题目', doc.questions.length, 0);
ok('资料标题', doc.title === '第 3 章 类和对象 · 补充讲义', doc.title);
ok('字数统计 > 300', doc.stats.words > 300, doc.stats.words);
ok('摘要取首个正文段落', doc.summary && doc.summary.indexOf('类是把') === 0, doc.summary);

/* ---------- 容错与边界 ---------- */
console.log('\n[3] 容错与边界');
const edge = [
  '### 第1题 下列关于继承的说法正确的是（ ）',
  '- 类型：单选题',
  '- 答案：C',
  '- A、派生类可以继承基类的构造函数',
  '- B、派生类不能访问基类的私有成员',
  '- C、派生类对象可以赋值给基类对象',
  '- D、继承一定是公有继承',
  '',
  '### 第2题',
  '判断：虚函数必须是类的成员函数。',
  '**答案**：对',
  '- 解析：虚函数是成员函数，静态函数不能是虚函数。',
  '',
  '### Q3 填空：C++ 中动态分配内存的运算符是 ____ ，释放的是 ____ 。',
  '- 答案：new、delete',
  '',
  '### 第4题 没有答案的题目',
  '- A. 选项一',
  '- B. 选项二',
  ''
].join('\n');
const e = P.parseDocument(edge, 'edge.md');
eq('容错文件题量 = 3', e.questions.length, 3);
eq('「A、」选项写法', e.questions[0].options.length, 4);
eq('答案字母识别', e.questions[0].answer, 'C');
eq('题干外置判断句 + **答案** 字段', e.questions[1].answer, true);
eq('下划线自动转空位', (e.questions[2].stem.match(/\{\{blank\}\}/g) || []).length, 2);
eq('顿号分隔多答案', e.questions[2].answers, ['new', 'delete']);
ok('缺答案产生告警', e.warnings.length === 1, JSON.stringify(e.warnings));

console.log('\n[4] 分区标题带入题型');
const sec = P.parseDocument('## 判断题\n\n### 1. C++ 是完全面向对象的语言。\n- 答案：错\n', 's.md');
eq('分区题型推断', sec.questions[0].type, 'tf');

console.log('\n[5] 空文件 / 非题目文件');
const empty = P.parseDocument('', 'empty.md');
eq('空文件题量 = 0', empty.questions.length, 0);
ok('空文件不抛错', Array.isArray(empty.warnings));

console.log('\n[6] 显示公式整理');
eq('多行 $$ 压成单行', P.normalizeMath('$$\na^2+b^2=c^2\n$$'),
  '$$a^2+b^2=c^2$$');
eq('代码块内的 $$ 保持原样', P.normalizeMath('```cpp\n$$x\n$$y\n```'), '```cpp\n$$x\n$$y\n```');
eq('行内公式不受影响', P.normalizeMath('已知 $x=1$ 时'), '已知 $x=1$ 时');

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项\n');
process.exit(fail ? 1 : 0);