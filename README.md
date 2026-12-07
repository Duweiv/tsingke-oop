<div align="center">

# 面向对象程序设计 · 课程学习平台

**把课程讲义、在线练习与学习数据，装进一个无需登录的网页。**

[![本地运行](https://img.shields.io/badge/本地运行-python%20-m%20http.server%208080-155EEF?style=flat-square)](#快速开始)
[![题库](https://img.shields.io/badge/题库-223%20道-0EA5E9?style=flat-square)](#题库与资料)
[![课件](https://img.shields.io/badge/课件-6%20章%20·%20499%20页-10B981?style=flat-square)](#题库与资料)
[![Markdown 导入](https://img.shields.io/badge/新增-Markdown%20本地导入-8B5CF6?style=flat-square)](#markdown-资料与题目导入)
[![授权](https://img.shields.io/badge/授权-课程学习使用-8B5CF6?style=flat-square)](#版权与致谢)

<img src="assets/screens/show-home.jpg" alt="面向对象程序设计课程学习平台首页" width="92%">

<sub>固定导航 · 单页切换 · 纯静态部署 · Markdown 本地导入</sub>

</div>

## 这个平台解决什么问题

一门课的讲义散在网盘里，练习册躺在 PDF 里，错题记在纸上，进度只能靠自己估。这个平台把它们收进同一个页面：**打开浏览器就能读、能练、能看进度**，不需要注册账号，也不需要安装任何软件。

面向对象程序设计课程学习平台把 6 章 499 页课件、223 道自测题、两版教材源码与学习统计整合为一个纯静态单页应用。首页、课程资料、答题练习、学习统计、联系我们五个模块在同一文档内切换，顶部导航固定不重建。学习记录保存在本机浏览器，可随时导出备份。

新增的 **Markdown 本地导入**让平台不再只依赖内置内容：把自己的讲义、习题拖进浏览器，立即渲染成页面，题目自动并入练习题库——所有解析都在本地完成，文件不会上传到任何服务器。

## 核心特色

- **单页应用，零刷新切换**：品牌、导航与操作区固定，内容区原地切换；hash 路由直达任一模块，刷新后仍停留在原位置。
- **Markdown 资料 / 题目导入（新增）**：拖拽或选择 `.md` 文件，复用站内 marked + DOMPurify + KaTeX + Prism 管线渲染；含题目格式的文件自动并入题库，练习、统计与首页计数实时联动。文件只保存在浏览器内存，刷新即清空。
- **内置 PDF 阅读器**：左侧页面缩略图、右侧连续滚动，滚动停止后按需渲染当前页；支持缩放、页码跳转、全屏演示与激光笔。线上 PDF 经线性化处理，配合 Range 流式加载，首屏无需等待整本课件。
- **完整的答题闭环**：单选点选即判、填空逐空校验、判断双按钮作答；答对自动跳题、答错停留解析。未作答锁定解析，作答后展示正确答案、知识点与拓展。
- **程序设计题深度呈现**：思路提示、参考实现、C++ 语法高亮、行号与复制下载，32 道题附运行结果截图，点击可放大。
- **学习统计与专业导出**：完成度、正确率、连续学习天数、题型与难度分布；一键导出 JSON / CSV / Markdown，CSV 使用中文表头与 ✅ / ❌ 状态，Excel 打开不乱码。
- **四款配色 × 深浅模式**：青衿 · 学术蓝、苍葭 · 青碧、缃叶 · 秋金、紫宸 · 紫微，与深浅色独立组合并自动记忆。
- **公式与 Markdown**：题干、选项、解析支持 `$…$`、`$$…$$` 公式与 Markdown 排版，由自托管 KaTeX 与 marked + DOMPurify 渲染。
- **全部资源自托管**：PDF.js、Prism、KaTeX、marked、DOMPurify 均放在仓库内，不依赖外部 CDN，校内网络与离线环境同样可用。

## 界面预览

<table>
  <tr>
    <td width="50%"><img src="assets/screens/show-home.jpg" alt="课程首页与数据看板" width="100%"></td>
    <td width="50%"><img src="assets/screens/show-library.jpg" alt="课程资料库" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>课程首页</b> · 章节图卡与数据看板</sub></td>
    <td align="center"><sub><b>课程资料库</b> · 课件、导图、复习与源码</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="assets/screens/show-viewer.jpg" alt="PDF 阅读器" width="100%"></td>
    <td width="50%"><img src="assets/screens/show-present.jpg" alt="全屏演示模式" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>PDF 阅读器</b> · 缩略图 + 连续滚动 + 按需渲染</sub></td>
    <td align="center"><sub><b>全屏演示</b> · 单页适屏、键盘翻页、激光笔</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="assets/screens/show-practice.jpg" alt="选择题练习与答案解析" width="100%"></td>
    <td width="50%"><img src="assets/screens/show-program.jpg" alt="程序设计题参考代码与运行结果" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>选择题练习</b> · 即时判分与逐项解析</sub></td>
    <td align="center"><sub><b>程序设计题</b> · 参考代码与运行结果</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="assets/screens/show-stats.jpg" alt="学习统计" width="100%"></td>
    <td width="50%"><img src="assets/screens/show-contact.jpg" alt="联系我们" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>学习统计</b> · 完成度、正确率与题型分布</sub></td>
    <td align="center"><sub><b>联系我们</b> · 课程咨询、勘误与平台建议</sub></td>
  </tr>
</table>

**教材源码浏览器**：章节与文件双栏导航，支持文件搜索、C++ 高亮、行号、复制、单文件下载与整包 ZIP。

<img src="assets/screens/show-code.jpg" alt="教材源码浏览器" width="100%">

## Markdown 资料与题目导入

课程资料页 → **导入 Markdown 资料 / 题目**：点击选择或直接拖拽 `.md` 文件到虚线区域。

| 场景 | 效果 |
| :--- | :--- |
| 普通讲义 `.md` | 出现在「导入资料」页签，点击卡片进入阅读器：左侧自动目录、右侧正文，支持代码高亮、表格与 `$$…$$` 公式 |
| 题目文件 `.md` | 除作为资料外，按格式解析出单选 / 填空 / 判断 / 程序设计题，并入在线题库，侧栏、题格、统计与导出同步更新 |
| 移除 / 清空 | 对应题目一并移除，计数还原，已有作答记录随之清理 |

- **纯前端、不上传**：`File.text()` 读取 → 本地解析 → 本地渲染，全程没有网络请求；文件只存在于浏览器内存，刷新页面即清空。
- **复用原有渲染**：Markdown 走 `assets/rich.js`，代码高亮走 Prism，题目交给 `assets/app.js` 既有的判分 / 统计 / 导出逻辑，不重写页面。
- **格式说明**：见 [`docs/导入格式说明.md`](docs/导入格式说明.md)；示例文件在 [`samples/`](samples)。

快速试一下：

```markdown
## 单选题

### 1. 下列关于构造函数的说法，正确的是（ ）
- 难度：1
- 知识点：构造函数
- A. 构造函数可以声明返回值类型
- B. 构造函数在对象创建时自动调用
- C. 构造函数不能被重载
- D. 构造函数只能有一个参数
- 答案：B
- 解析：构造函数没有返回类型，可以重载，对象创建时由系统自动调用。
```

## 题库与资料

| 题型 | 数量 | 呈现方式 |
| :--- | ---: | :--- |
| 单选题 | 100 | 题干可内嵌代码，选项即时判分 |
| 填空题 | 30 | 逐空校验，聚焦关键词与术语 |
| 判断题 | 60 | 易混概念辨析，答错进入错题本 |
| 程序设计题 | 33 | 思路提示、参考实现、32 张运行结果截图 |
| **合计** | **223** | 覆盖概念、语法、程序阅读与综合设计 |

课程资料共 12 项：

- 课件讲义 6 章，共 499 页
- 思维导图总结 1 份
- 期末复习综合指导 1 份
- 推荐阅读 2 项（教材封面、C++ 之父签名）
- 教材源码 2 套（第 2 版 9 章 141 文件、第 3 版 7 章 195 文件）

> 以上为内置内容；通过 Markdown 导入的资料与题目会在其上叠加，不会修改 `data/questions.json` 与 `library/data.json`。

## 技术实现

| 能力 | 方案 | 实现要点 |
| :--- | :--- | :--- |
| 页面架构 | 原生 HTML / CSS / JavaScript | 单页视图切换、hash 路由、无框架无构建 |
| PDF 阅读 | 自托管 PDF.js | 线性化 PDF、Range 流式加载、按需渲染、缩略图 |
| 代码高亮 | 自托管 Prism | C++ 语法、行号、三套代码配色、复制与下载 |
| 数学公式 | 自托管 KaTeX | 行内与独立公式，字体随仓库分发 |
| Markdown | marked + DOMPurify | 先解析再净化，代码块中的 `$` 与反斜杠不误解析 |
| Markdown 导入 | `assets/md-parser.js` + `assets/importer.js` | 纯函数解析、内存态存储、复用 Rich / Prism / app.js 渲染与判分 |
| 数据存储 | localStorage | 作答、收藏、主题与进度均在本机，可导出迁移；导入内容仅内存 |
| 部署 | 静态托管 | GitHub Pages / 任意静态服务器 |

## 快速开始

仓库根目录即站点根目录，克隆后启动任意静态服务器即可（必须走 HTTP，`file://` 下无法读取 JSON 文件）：

```bash
git clone <你的仓库地址>
cd OOP-Course
python3 -m http.server 8080        # Windows：py -m http.server 8080
```

浏览器打开 <http://localhost:8080>。无需 Node、无需构建、无需数据库。

然后到「课程资料」页点击 **导入 Markdown 资料**，选择 `samples/示例-练习题.md` 体验完整流程。

## 测试

```bash
node tests/parser.test.js     # 解析器单元测试：35 项断言，无需浏览器
node tests/e2e.js             # 端到端：无头 Edge/Chrome + CDP，40 项断言 + 截图
```

`tests/e2e.js` 默认访问 `http://127.0.0.1:8765`，可用 `OOP_BASE` 覆盖；浏览器路径可用 `OOP_EDGE` 指定。
详细步骤见 [`docs/修改方案与部署说明.md`](docs/修改方案与部署说明.md) 第 7 节。

## 部署

站点为纯静态资源，把以下内容上传到任意静态托管即可（无需后端与环境变量）：

```
index.html  assets/  data/  library/  samples/  docs/  .nojekyll
```

- **GitHub Pages**：Settings → Pages → Source 选 `main` / root，仓库根目录即站点根目录
- **Netlify / Vercel / Cloudflare Pages**：发布目录填仓库根目录，无需构建命令
- **Nginx / IIS / 校内服务器**：删除站点默认页，把文件放进站点根目录即可
- **完全离线**：目录拷到 U 盘，用 `python -m http.server` 打开

打包与升级、回滚说明见 [`docs/修改方案与部署说明.md`](docs/修改方案与部署说明.md) 第 8 节。

## 目录结构

```text
.
├── index.html               # 单页应用入口：首页 / 资料 / 练习 / 统计 / 联系
├── assets/
│   ├── app.js               # 答题、统计、导出；末尾提供 __OOPBank 题库扩展钩子
│   ├── library.js           # 资料库、PDF 阅读器、源码浏览器；提供 setExtra 注入钩子
│   ├── md-parser.js         # 【新增】Markdown 资料 / 题目解析器（纯函数）
│   ├── importer.js          # 【新增】导入面板、内存态存储、Markdown 阅读器
│   ├── import.css           # 【新增】导入面板与阅读器样式（仅 .imp-* / .md-*）
│   ├── rich.js              # Markdown + KaTeX 渲染管线（导入复用）
│   ├── styles.css           # 应用样式、深浅色与响应式
│   ├── nav.css / shell.js   # 固定导航与 hash 路由
│   ├── code.css / code-theme.js  # 代码高亮与三套配色
│   ├── katex/ marked/ purify/    # 自托管公式与 Markdown
│   ├── pdfjs/ prism/        # 自托管 PDF.js 与代码高亮
│   └── screens/             # README 与页面使用的界面截图
├── data/questions.json      # 223 题结构化题库
├── library/                 # 课件 PDF、导图、复习资料与源码
├── samples/                 # 【新增】导入示例：课程资料 / 练习题
├── tests/                   # 【新增】parser.test.js、e2e.js、截图
├── docs/                    # 【新增】修改方案与部署说明、导入格式说明
└── README.md
```

## 兼容性与性能

- 面向桌面端 Chrome、Edge、Safari、Firefox 设计，窄屏自动收起侧栏，保留核心阅读与答题能力。
- PDF 线性化后首屏只渲染当前窗口约 3 页，长文档滚动时按需补渲染。
- 题库、代码与公式资源全部本地化，不依赖外部 CDN；校内网络或断网环境下的本地部署同样可用。
- 作答记录写入 `localStorage`，不向任何第三方服务发送；导入的 Markdown 只存在于内存。

## 路线图

- [x] 单页应用、课程资料库、PDF 阅读器与全屏演示
- [x] 223 题题库、即时判分、错题本、收藏与学习统计
- [x] 四款配色、深浅模式、公式与 Markdown 渲染
- [x] JSON / CSV / Markdown 学习记录导出
- [x] Markdown 资料与题目本地导入、题库动态扩展
- [ ] 解析内容按知识点持续人工润色
- [ ] 导入资料导出为学习记录附件

## 参与与反馈

- 发现题干、选项、答案或解析有误，欢迎提 Issue，请注明题型、题号与判断依据。
- 课程咨询、教学合作与平台建议，可发送邮件至 <1955126156@qq.com>。
- 如果这个项目对你的课程学习或教学有帮助，欢迎点一个 ⭐ Star。

## 作者

**朱传凯　学号 202511160134**

山东师范大学 · 计算机与人工智能学院

课程建设 · 平台设计 · 题库整理

[Email](mailto:1955126156@qq.com)

## 版权与致谢

本平台及开发的配套《面向对象程序设计综合辅导与练习》资料仅供课程学习使用。未经作者书面许可，不得用于商业出版、复制、发行或网络传播。

**版权所有 © 2026 朱传凯（学号 202511160134）保留所有权利。**

特别感谢开源社区提供的 PDF.js、Prism、KaTeX、marked 与 DOMPurify。