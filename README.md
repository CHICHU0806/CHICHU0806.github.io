# CHICHU · 我觉得彳亍

个人网站，收录机器人电控教程、数学推导与项目记录。Astro 在构建时把每篇 Markdown 生成独立的 HTML。页面可以直接打开、刷新和分享，不需要应用服务器或数据库。

## 本地运行

使用 Node.js 22.23.4 或更新版本和 npm 9.6.5 或更新版本。本次在 Node.js 24.15.0 上验证。PowerShell 下可以直接运行 `npm.cmd`。

```powershell
npm.cmd ci
npm.cmd run dev
```

开发时按终端显示的地址访问。准备发布或验收时执行以下命令。

```powershell
npm.cmd run verify
npm.cmd run preview
```

`verify` 依次运行 Astro 类型检查、静态构建和 Node 测试。`npm test` 单独执行时读取已有的 `docs/`，修改源码后请先构建。通过 HTTP 预览，避免用 `file://` 打开生成文件。

## 写一篇文章

在 `src/posts/` 任意子目录新增一个 UTF-8 编码的 `.md` 文件即可。文件名和子目录只用于自己整理材料。下面是一份可以直接使用的草稿。

```markdown
---
slug: "4-1"
title: "用串口读出第一组数据"
date: "2026-12-20"
series: "crtc"
order: 1
summary: "从串口接线开始，在上位机核对单片机发出的第一组数据。"
tags: ["STM32", "USART"]
featured: false
draft: true
---

## 先接好串口

在这里写实验步骤。
```

- 将 `draft` 改为 `false` 即可预览和生成公开页面。草稿从列表、详情和搜索中排除。仓库中的源文件和 `public/` 下的素材仍可能公开，请勿放入凭据、授权链接或私人图片。
- `slug` 决定网址，例如 `/posts/4-1/`。使用小写字母、数字和连字符，在同一集合内保持唯一。移动文件或改标题时保持 `slug` 不变，避免旧链接失效。`featured` 已用于文章精选页。
- `date` 是带引号的 `YYYY-MM-DD` 文本，控制列表排序，没有定时发布功能。全部文章按日期从新到旧排列，同日按 `slug` 的自然顺序排列。
- `series` 可选 `tools`、`f407`、`h723`、`math`、`crtc`。系列页和前后篇优先按 `order` 升序排列。省略 `order` 的文章排在有编号的文章后面。同序按日期从早到晚，再按 `slug` 排列。
- `tags`、`order`、`featured`、`draft` 可省略。默认标签为空、没有编号、非精选、公开。首页显示最近三篇文章，`featured: true` 的文章同时进入精选页。
- 页面标题由 `title` 生成，正文从 `##` 开始。二至四级标题进入阅读目录。用美元符号写行内公式，用一对双美元符号包围独立公式。代码围栏后写语言名，例如 `cpp`。原始 HTML 会被转义。

把图片放在 `public/images/` 下。正文引用从 `/images/` 开始，构建时会补上站点子路径和本地图片尺寸。两张图写在同一段会并排显示。保留原始截图，构建会生成适合阅读栏的 WebP 候选。点开大图时读取原图。

```markdown
![接线图](/images/posts/demo/wiring.png) ![实验结果](/images/posts/demo/result.png)

另见 [CAN 通信笔记](/posts/1-1/)。
```

## 写项目和扩展系列

- 参照 [imu.md](src/projects/imu.md) 在 `src/projects/` 下写项目。保留通用字段，用 `category` 代替 `series`，去掉 `order`。`related: ["3-1", "3-2"]` 按指定顺序关联已发布文章，这些文章末尾会自动出现返回项目的链接。引用重复、缺失或未发布的文章时构建会失败。首页展示最近两个设置了 `featured: true` 的项目。
- 新增系列只需在 [series.ts](src/data/series.ts) 增加一项稳定的英文标识、标题和说明，再在文章里使用该标识。空系列也有独立入口。
- 名称、主导航、外部链接在 [site.ts](src/data/site.ts)。首页引言和个人经历分别在 [首页](src/pages/index.astro) 与 [关于页](src/pages/about.astro)。

## 代码分工

| 要修改的内容 | 入口 | 负责的部分 |
| --- | --- | --- |
| 内容字段 | [content.config.ts](src/content.config.ts) | 加载文章与项目，校验日期、栏目、必填项和未知字段 |
| 排序与关联 | [content.ts](src/lib/content.ts) | 过滤草稿、生成系列顺序、解析项目关联 |
| 网址 | [pages](src/pages) 和 [links.ts](src/lib/links.ts) | 文件路由、稳定的详情地址、统一处理部署前缀 |
| 站点地图 | [sitemap.mjs](src/lib/sitemap.mjs) | 从 Astro 的构建结果生成 sitemap.xml，根目录部署时一并生成 robots.txt |
| 正文 | [markdown-processor.js](src/lib/markdown-processor.js) 和 [markdown.js](src/lib/markdown.js) | 构建时生成标题锚点、代码高亮、KaTeX、图片尺寸 |
| 布局与视觉 | [layouts](src/layouts)、[components](src/components)、[theme.css](src/theme.css)、[styles](src/styles) | 共用页面框架、文章阅读布局、组件、紫金配色与正文排版 |
| 日夜切换 | [Site.astro](src/layouts/Site.astro)、[ThemeSwitch.astro](src/components/ThemeSwitch.astro) | 首屏确定颜色，按钮管理切换、系统偏好、跨标签同步和动效 |
| 正文插图 | [responsive-images.mjs](src/lib/responsive-images.mjs) | 只处理静态构建中的正文图片，按内容缓存尺寸候选 |
| 搜索 | [索引生成](src/pages/search.json.ts)、[匹配规则](src/lib/search.ts)、[交互](src/scripts/search.ts) | 首次打开搜索时下载标题、系列或项目分组、摘要、标签和章节索引，不下载正文 |
| 阅读交互 | [reader.ts](src/scripts/reader.ts) | 阅读进度、目录跟随、代码复制和图片放大 |
| 首页演示 | [MotionStudy.astro](src/components/motion/MotionStudy.astro)、[playback.ts](src/components/motion/playback.ts)、[timeline.ts](src/components/motion/timeline.ts) | 画面和控件、播放与可见性、时间和帧换算 |
| 回归测试 | [tests](tests) | 路由、内部链接、响应式资源、标题、系列顺序、搜索、公式、代码、媒体边界和逐帧定位 |

搜索支持 `Ctrl / ⌘ + K` 或 `/`，空格分隔的关键词可以分布在不同字段或章节。命中单个章节时直接定位到该标题。无 JavaScript 时仍可通过普通链接浏览文章、项目、系列、目录、公式和代码。

## 首页运动学演示

这是一次离线解算和渲染的串联腿跳跃，用来观察机构运动。没有在网页里运行策略，也没有使用实机跳跃录像。两个机位固定，前侧能看到整车和接地阴影，正侧的标记跟随轮轴。马头和红色识别条是展示涂装。

- [展示素材](src/assets/motion) 只保留一张 WebP 首帧和两条无声 H.264 回放。建站、安装依赖和部署都不需要机器人模型、渲染器或训练环境。原始模型、几何网格、标定值和逐帧姿态保留在站点仓库外。
- 两条回放同为 144 帧、30 fps，默认以实际动作时间的 0.25 倍速播放。选择速度可以切换到 0.5 倍或原速。拖动进度条或用左右方向键逐帧查看，切换视角保留进度。换素材时要同时核对时间轴和相位测试。
- 浏览器先显示静态线稿，再根据页面和展示区是否可见决定是否播放。第二个视角按需加载。浏览器报告减少动态效果、省流量或慢速网络时，等待手动播放。没有脚本或不支持视频时仍保留静态画面。

## 性能与验收

正文里的本地 PNG、JPEG 和 WebP 在构建后按需生成 800、1440 像素宽的候选，尺寸不超过原图。原尺寸候选使用无损压缩，大于等于源文件的候选会被丢弃。缓存位于 Astro 的构建缓存目录，修改编码规则时同步更新缓存版本。原图和候选都在发布目录，访客只需下载设备选中的尺寸。

数学页保留 KaTeX 的 HTML 和 MathML，只输出 WOFF2 数学字体。公式和代码块在构建时估算占位高度，支持 `content-visibility` 的浏览器可以推迟离屏排版。阅读器在滚动时使用缓存的标题位置，只检查视口附近的横向滚动区。

发布前除了执行 `npm.cmd run verify`，还应在浏览器检查手机和桌面布局、日夜切换、帧定位、切换视角、长文末尾的目录链接、图片放大和代码复制。首次访问遵循系统配色，手动选择保存在 `chichu:theme`。系统要求减少动态效果时跳过主题扩散动画。

## 静态部署

[线上网站](https://chichu0806.github.io/) 使用 [GitHub 仓库](https://github.com/CHICHU0806/CHICHU0806.github.io) 的 `master` 分支和 `/docs` 发布目录。[astro.config.mjs](astro.config.mjs) 默认从根路径 `/` 提供页面，使用线上域名生成 canonical 链接。

日常编辑只改 `src/` 或 `public/`。发布前先运行 `npm.cmd run verify`，核对变更后将源码和重新生成的 `docs/` 一起提交，推送到 `master` 后 GitHub Pages 会部署静态文件。`public/.nojekyll` 会随构建复制到发布目录。首页保留旧书签跳转，例如 `/#/posts/1-1` 会进入 `/posts/1-1/`，`/#/projects/1` 会进入 `/projects/1/`。旧书签跳转需要 JavaScript。

仅在部署到其他域名或子路径时设置下面的环境变量，然后在同一终端构建并预览。`SITE_URL` 只填站点域名和协议，路径单独放在 `SITE_BASE`。

```powershell
$env:SITE_BASE = "/blog/"
$env:SITE_URL = "https://example.org"
npm.cmd run verify
npm.cmd run preview
```

停止预览后，恢复默认根路径可执行以下命令。

```powershell
Remove-Item Env:SITE_BASE, Env:SITE_URL -ErrorAction SilentlyContinue
npm.cmd run verify
```

构建与本地预览都不会发布到远端。部署方式可参考 [Astro 内容集合](https://docs.astro.build/en/guides/content-collections/) 和 [GitHub Pages 部署说明](https://docs.astro.build/en/guides/deploy/github/)。

## 维护备注

- 迁移时保留了旧站的六篇文章和一个项目。BSP_FDCAN 文章原有四张图仅保留了临时授权地址，仓库缺少原图。对应段落已用文中已有的配置和调试数据说明。取得原图后可按上面的图片写法补回。
- 技术文章中的实验数据来自原有记录。自动测试覆盖渲染与站内链接，不能代替硬件复测或外链长期可用性检查。
- 标题使用自托管的 Noto Serif SC 700 字体子集，许可见 [OFL.txt](public/fonts/OFL.txt)。新增标题字符缺字时使用系统衬线字体。站标沿用原有千里马图形。
- 排版参考 [Anthony Fu](https://antfu.me/) 和 [Paco Coursey](https://paco.me/)。首页机械交互的思路参考 [Bartosz Ciechanowski 的 Mechanical Watch](https://ciechanow.ski/mechanical-watch/)。陀螺仪由本项目代码绘制。
