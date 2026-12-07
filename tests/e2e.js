/* 端到端验证：无头 Edge + CDP（Node 内置 WebSocket，无需任何依赖）
 * 用法：先启动静态服务器（python -m http.server 8765），再执行
 *   node tests/e2e.js
 * 校验：作者信息替换、Markdown 资料渲染、题目并入题库、计数联动、移除还原。
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = process.env.OOP_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = process.env.OOP_BASE || 'http://127.0.0.1:8765';
const PORT = 9333;
const profile = path.join(os.tmpdir(), 'oop-e2e-' + Date.now());
const shots = path.join(__dirname, 'screenshots');
fs.mkdirSync(shots, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CARDS = '.lib-card, .feature-card, .reading-card, .code-card';

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}

(async () => {
  if (!fs.existsSync(EDGE)) throw new Error('未找到浏览器：' + EDGE);
  const edge = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--window-size=1440,1024', 'about:blank'
  ], { stdio: 'ignore' });

  let version = null;
  for (let i = 0; i < 80; i++) {
    try { version = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); break; }
    catch (e) { await sleep(250); }
  }
  if (!version) throw new Error('DevTools 未就绪');

  const target = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let seq = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else events.push(msg);
  };
  const send = (method, params) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });

  const errors = [];
  const collect = setInterval(() => {
    while (events.length) {
      const m = events.shift();
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        errors.push('EXCEPTION: ' + ((d.exception && d.exception.description) || d.text));
      } else if (m.method === 'Network.responseReceived') {
        const r = m.params.response;
        /* 纯静态部署下 app.js 会探测 /api/health 与 /data/classes.json，404 属预期 */
        if (r.status >= 400 && !/\/api\//.test(r.url) && !/\/data\/classes\.json/.test(r.url)) {
          errors.push('HTTP ' + r.status + ' ' + r.url);
        }
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('CONSOLE: ' + m.params.args.map((a) => a.value || a.description || a.type).join(' '));
      }
    }
  }, 100);

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) {
      throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    }
    return r.result.value;
  };
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(shots, name + '.png');
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  };

  try {
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Log.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1024, deviceScaleFactor: 1, mobile: false });

    console.log('\n[1] 首屏加载');
    await send('Page.navigate', { url: BASE + '/index.html#home' });
    await sleep(2600);
    ok('页面标题', (await evaluate('document.title')).indexOf('面向对象程序设计') === 0);
    eq('题库就绪', await evaluate('!!(window.__OOPBank && window.__OOPBank.ready())'), true);
    eq('初始题量 223', await evaluate('window.__OOPBank.total()'), 223);
    eq('资料库初始 12 项', await evaluate('document.querySelectorAll("#libSections article").length'), 12);

    console.log('\n[2] 作者 / 联系人 / 版权信息');
    const body = await evaluate('document.body.innerText');
    ok('正文不含旧作者名', body.indexOf('张庆科') < 0 && body.indexOf('tsingke') < 0,
      { zhang: body.indexOf('张庆科'), tsingke: body.indexOf('tsingke') });
    ok('页脚版权含姓名与学号',
      /©\s*2026\s*朱传凯（学号 202511160134）/.test(await evaluate('document.querySelector(".footer-note").textContent')));
    eq('联系方式已替换',
      await evaluate('[...document.querySelectorAll(\'a[href^="mailto:"]\')].map(a=>a.getAttribute("href"))'),
      ['mailto:1955126156@qq.com', 'mailto:1955126156@qq.com']);
    eq('题库 meta.author', await evaluate('(async () => (await (await fetch("data/questions.json")).json()).meta.author)()'), '朱传凯');

    console.log('\n[3] 导入 Markdown 题目文件');
    const quizMd = fs.readFileSync(path.join(__dirname, '../samples/示例-练习题.md'), 'utf8');
    const addQuiz = await evaluate(`(async () => {
      const text = ${JSON.stringify(quizMd)};
      const item = window.MDImport.addText('示例-练习题.md', text);
      return { id: item.id, q: item.questionCount, part: item.practicePart, total: window.__OOPBank.total() };
    })()`);
    eq('识别到 8 道题', addQuiz.q, 8);
    eq('题库总量 223 → 231', addQuiz.total, 231);
    eq('页面计数同步', await evaluate('[...document.querySelectorAll("[data-qtotal]")].map(e=>e.textContent)'),
      ['231', '231', '231', '231', '231', '231']);
    eq('侧栏题型计数', await evaluate('["choice","fill","tf","program"].map(p=>document.querySelector(\'[data-pcount="\'+p+\'"]\').textContent)'),
      ['103', '32', '62', '34']);
    eq('导入分区卡片数', await evaluate('document.querySelectorAll(".lib-sec[data-cat=\\"imported\\"] .imp-card").length'), 1);
    eq('资料库总数 12 → 13', await evaluate('document.querySelectorAll("#libSections article").length'), 13);
    eq('导入 tab 文案', await evaluate('document.querySelector(\'.lib-tab[data-cat="imported"]\').textContent'), '导入资料 (1)');

    console.log('\n[4] 题目已并入练习');
    await evaluate('location.hash = "#practice/choice"');
    await sleep(1200);
    eq('选择题共 103 题（含导入）', await evaluate('document.querySelectorAll("#qgrid .qbtn").length'), 103);
    eq('题格进度分母同步', await evaluate('document.querySelector("#qgridMeta").textContent'), '0/103');
    const lastChoice = await evaluate(`(() => {
      const btns = [...document.querySelectorAll('#qgrid .qbtn')];
      return btns[btns.length - 1].textContent.trim();
    })()`);
    ok('最后一题为导入题', /10[0-3]/.test(lastChoice), lastChoice);
    await evaluate('location.hash = "#library"');
    await sleep(700);

    console.log('\n[5] Markdown 资料渲染');
    await evaluate('document.querySelector(\'.lib-tab[data-cat="imported"]\').click()');
    await sleep(600);
    await evaluate('document.querySelector(".imp-card [data-open]").click()');
    await sleep(500);
    eq('阅读器已打开', await evaluate('document.querySelector("#mdReader").hidden'), false);
    eq('阅读器标题', await evaluate('document.querySelector("#mdTitle").textContent'), '面向对象程序设计 · 导入题目示例');
    ok('标题渲染为 h1', await evaluate('!!document.querySelector("#mdDoc h1")'));
    ok('二级标题渲染', (await evaluate('document.querySelectorAll("#mdDoc h2").length')) >= 4);
    ok('代码块高亮', (await evaluate('document.querySelectorAll("#mdDoc pre code .token").length')) > 5);
    ok('目录生成', (await evaluate('document.querySelectorAll("#mdToc a").length')) >= 5);
    ok('阅读器自适应视口', await evaluate(`(() => {
      const r = document.querySelector('.md-shell').getBoundingClientRect();
      return r.width <= innerWidth && r.height <= innerHeight && r.width > 800;
    })()`));
    await shot('01-import-quiz-reader');

    await evaluate('document.querySelector("#mdClose").click()');
    await sleep(300);
    eq('阅读器已关闭', await evaluate('document.querySelector("#mdReader").hidden'), true);

    console.log('\n[6] 导入 Markdown 纯资料');
    const docMd = fs.readFileSync(path.join(__dirname, '../samples/示例-课程资料.md'), 'utf8');
    const addDoc = await evaluate(`(async () => {
      const item = window.MDImport.addText('示例-课程资料.md', ${JSON.stringify(docMd)});
      return { id: item.id, q: item.questionCount, total: window.__OOPBank.total(), words: item.words };
    })()`);
    eq('资料不含题目', addDoc.q, 0);
    eq('题库不变 231', addDoc.total, 231);
    ok('字数统计', addDoc.words > 300, addDoc.words);
    await sleep(500);
    await evaluate('document.querySelector(\'.imp-card[data-id="' + addDoc.id + '"] [data-open]\').click()');
    await sleep(600);
    ok('资料正文渲染', (await evaluate('document.querySelector("#mdDoc").textContent')).indexOf('构造函数') > 0);
    ok('KaTeX 公式渲染', (await evaluate('document.querySelectorAll("#mdDoc .katex").length')) > 0);
    ok('表格渲染', (await evaluate('document.querySelectorAll("#mdDoc table").length')) > 0);
    await shot('02-import-material-reader');
    await evaluate('document.querySelector("#mdClose").click()');

    console.log('\n[7] 移除还原');
    const removed = await evaluate(`(() => {
      const items = window.MDImport.items();
      const quiz = items.filter(i => i.questionCount)[0];
      window.MDImport.remove(quiz.id);
      return { total: window.__OOPBank.total(), left: window.MDImport.items().length };
    })()`);
    eq('移除题目文件后题库回到 223', removed.total, 223);
    eq('还剩 1 个导入文件', removed.left, 1);
    await sleep(400);
    eq('页面计数回落', await evaluate('document.querySelector("[data-qtotal]").textContent'), '223');
    await evaluate('window.MDImport.clear()');
    await sleep(400);
    eq('清空后资料库回到 12 项', await evaluate('(document.querySelector(\'.lib-tab[data-cat="all"]\').click(), document.querySelectorAll("#libSections article").length)'), 12);

    console.log('\n[8] 布局完整性与截图');
    ok('无横向溢出', await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'));
    ok('导入面板可见且尺寸正常', await evaluate(`(() => {
      const r = document.querySelector('#impZone').getBoundingClientRect();
      return r.width > 600 && r.height > 120;
    })()`));
    ok('导入 tab 可见', await evaluate(`(() => {
      const r = document.querySelector('.lib-tab[data-cat="imported"]').getBoundingClientRect();
      return r.width > 40 && r.height > 20;
    })()`));
    await evaluate('location.hash = "#library"');
    await sleep(700);
    await shot('03-library-with-import-panel');
    await evaluate('location.hash = "#home"');
    await sleep(900);
    await shot('04-home');
    await evaluate('location.hash = "#practice/choice"');
    await sleep(1200);
    await shot('05-practice');
    eq('无 JS 运行时错误', errors.length, 0);
    if (errors.length) console.log(errors.join('\n'));

    console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  } catch (e) {
    fail++;
    console.error('\n执行失败：', e.message);
    try { await shot('99-error'); } catch (e2) { /* ignore */ }
  } finally {
    clearInterval(collect);
    try { ws.close(); } catch (e) { /* ignore */ }
    try { await fetch('http://127.0.0.1:' + PORT + '/json/close/' + target.id); } catch (e) { /* ignore */ }
    edge.kill();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    process.exit(fail ? 1 : 0);
  }
})();