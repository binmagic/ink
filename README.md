# InkTools · 公众号编辑助手

一个**完全原创**的 Chrome MV3 扩展。在微信公众号文章编辑页(`mp.weixin.qq.com`)注入工具按钮,通过侧边栏(Side Panel)提供字数统计、标题评分、排版体检、目录大纲、一键排版、Markdown 导出等编辑辅助功能。

> **原创性声明**:项目代码、资源、品牌均为原创,不含任何第三方商业扩展的代码/资源/协议。后端相关一律为本地 mock。

- **版本**:0.1.0(已实现第一梯队 6 个纯前端功能)
- **目标平台**:Chrome 114+(依赖 Side Panel API)

## 功能一览

当前 6 个功能均为**纯前端规则实现,不依赖任何后端**,侧边栏打开即自动读取当前文章正文:

| 功能 | 组件 | 说明 |
| --- | --- | --- |
| 字数统计 | `WordCount.tsx` | 中英混合字数、字符数(含/不含空格)、阅读时长(按 400 字/分钟估算) |
| 标题评分 | `TitleScore.tsx` | 纯规则打分:标题长度、是否含数字、悬念/疑问引导词、emoji 点缀、标题党风险词 |
| 排版体检 | `Inspector.tsx` | 检测中英文之间缺空格、重复标点、中文混用半角标点、连续空格、长句偏多 |
| 目录大纲 | `Outline.tsx` | 扫描正文 h1–h3 生成目录树,点击条目滚动定位到编辑器对应位置 |
| 一键排版 | `AutoFormat.tsx` | 清爽 / 雅致 / 紧凑 三套模板,以内联样式写回正文(可在编辑器内 Ctrl+Z 撤销) |
| 导出 Markdown | `MarkdownExport.tsx` | 原创最小 HTML→Markdown 转换,将正文下载为 `.md` 文件 |

## 技术栈

- **Manifest V3**(Service Worker + Side Panel + content script)
- **esbuild** 多入口打包:`background` / `content` / `sidepanel` 各一个 bundle
- **React 18** + **MobX**(`mobx-react-lite`)+ **Ant Design 5** + **@emotion**
- **TypeScript**(`strict`),类型安全的三端消息层
- 中文 UI(antd `zhCN` locale)

## 目录结构

```
ink/
├── build.mjs              # esbuild 多入口构建脚本(支持 --watch)
├── src/
│   ├── manifest.json
│   ├── shared/            # 三端共享
│   │   ├── types.ts       # MessageMap 消息契约 + 数据类型
│   │   └── messaging.ts   # 类型安全 RPC(sendToBackground / sendToTab / onMessage)
│   ├── background/        # Service Worker
│   │   ├── index.ts       # 消息路由 + sidePanel 行为
│   │   └── dnr-rules.ts   # declarativeNetRequest 动态规则
│   ├── content/
│   │   └── index.ts       # 注入编辑页:浮动按钮 + 读写正文 DOM
│   └── sidepanel/         # React 应用
│       ├── main.tsx       # createRoot 入口
│       ├── App.tsx        # 布局 + 挂载各功能卡片
│       ├── store.ts       # MobX editorStore(正文文本 + 派生统计)
│       └── features/      # 6 个功能卡片(见上表)
├── assets/icons/          # 扩展图标(16/48/128)
└── dist/                  # 构建产物(加载到 Chrome 的目录)
```

## 三端架构

扩展运行在三个相互隔离的上下文中,所有通信**只走** `src/shared/messaging.ts`,以 `src/shared/types.ts` 的 `MessageMap` 为单一契约源:

- **background**(Service Worker):打开侧边栏、点击工具栏图标的行为配置、启动时注册 DNR 规则。
- **content**:唯一读写公众号编辑页 DOM 的地方,所有 DOM 访问统一经 `getEditorBody()` 入口。
- **sidepanel**:React UI 与 MobX 状态,通过 `sendToActiveTab` 向 content 取数/下发操作。

### 消息契约(MessageMap)

| 消息 | 方向 | 用途 |
| --- | --- | --- |
| `OPEN_SIDE_PANEL` | content/sidepanel → background | 请求打开侧边栏 |
| `GET_EDITOR_TEXT` | sidepanel → content | 读取当前编辑器正文(纯文本 + 标题 + HTML) |
| `GET_OUTLINE` | sidepanel → content | 读取正文标题树生成目录 |
| `SCROLL_TO_ANCHOR` | sidepanel → content | 滚动定位到指定锚点 |
| `APPLY_FORMAT` | sidepanel → content | 对正文套用排版样式模板(写回 DOM) |

### 消息链路示例

```
浮动按钮点击
  → content:   sendToBackground("OPEN_SIDE_PANEL")
  → background: chrome.sidePanel.open()

侧边栏打开
  → sidepanel: sendToActiveTab("GET_EDITOR_TEXT")
  → content:   读取 #ueditor_0 iframe 正文 + #title
  → sidepanel: MobX store 计算字数 → antd 卡片展示
```

## 开发

```bash
npm install
npm run dev        # esbuild watch + inline sourcemap,改代码自动重建到 dist/
npm run build      # 生产构建(minify,无 sourcemap)
npm run typecheck  # tsc --noEmit
```

> 提交前必过 `npm run typecheck` 与 `npm run build`。

## 加载到 Chrome

1. `npm run build`(或 `npm run dev` 保持 watch)
2. 打开 `chrome://extensions`,开启「开发者模式」
3. 「加载已解压的扩展程序」→ 选择 `dist/` 目录
4. 打开 `mp.weixin.qq.com` 文章编辑页 → 右下角出现蓝色「Ink」按钮
5. 点击按钮(或点工具栏图标)→ 侧边栏打开 → 展示各功能卡片,点卡片右上角「刷新」重新读取

> 改了 `manifest.json` / html / icons 后,需在扩展页点该插件的刷新按钮重新加载。

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `sidePanel` | 侧边栏 UI |
| `tabs` | 定位当前活动标签页以与 content 通信 |
| `storage` | 本地配置存储 |
| `declarativeNetRequest` | 为 `mmbiz.qpic.cn` 图片改 Referer,绕防盗链的正当用途 |

Host 权限:`https://mp.weixin.qq.com/*`(注入编辑页)、`https://mmbiz.qpic.cn/*`(图片资源)。

## 扩展新功能

1. **加契约**:在 `src/shared/types.ts` 的 `MessageMap` 追加一条 `NEW_MSG: { req: ...; res: ... }`。
2. **收发两端**:用 `sendToBackground` / `sendToTab` / `sendToActiveTab` 发送,用 `onMessage({ NEW_MSG: ... })` 在对应上下文注册 handler,自动获得类型约束。
3. **侧边栏 UI**:新功能写成 `src/sidepanel/features/XXX.tsx`,在 `App.tsx` 挂载。跨功能共享状态进 `editorStore`,功能内局部状态用 `useState`。

## 详细文档

- **项目指引** → `CLAUDE.md`
- **编码规范** → `.claude/rules/coding-style.md`
- **消息层约定(最关键)** → `.claude/rules/messaging.md`
- **构建与加载** → `.claude/rules/build-and-load.md`
- **系统架构** → `docs/reference/architecture.md`
- **新增功能扩展指南** → `docs/reference/extending.md`
- **AI 写作模块设计稿(0.2.0 规划)** → `docs/ai-design.md`
