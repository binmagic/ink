# CLAUDE.md

本文件为在 InkTools 项目中工作的 Claude Code 提供指引。**本项目与上层 `/Users/bianxueming/Downloads/CLAUDE.md`(一个无关的 Unreal Engine 项目)无关——在本目录下一律以本文件为准。**

## 项目概览

**InkTools · 公众号编辑助手** 是一个完全原创的 Chrome MV3 扩展,在微信公众号文章编辑页(`mp.weixin.qq.com`)注入工具,通过侧边栏(Side Panel)提供字数统计、标题评分、排版体检、目录大纲、一键排版、Markdown 导出等编辑辅助功能。

> 原创性声明:项目代码、资源、品牌均为原创,不含任何第三方商业扩展的代码/资源/协议。后端相关一律为本地 mock。

- **版本**:0.1.0(已实现第一梯队 6 个纯前端功能)
- **目标平台**:Chrome 114+(依赖 Side Panel API)

## 技术栈

- **Manifest V3**(Service Worker + Side Panel + content script)
- **esbuild** 多入口打包(`build.mjs`):`background` / `content` / `sidepanel` 各一个 bundle
- **React 18** + **MobX**(`mobx-react-lite`)+ **Ant Design 5** + **@emotion**
- **TypeScript**(`strict`),类型安全的三端消息层
- 中文 UI(antd `zhCN` locale),代码注释与文档均为中文

## 构建命令

```bash
npm install
npm run dev        # esbuild watch + inline sourcemap,改代码自动重建到 dist/
npm run build      # 生产构建(minify,无 sourcemap)
npm run typecheck  # tsc --noEmit,提交前必过
```

## 加载到 Chrome

1. `npm run build`(或 `npm run dev`)
2. 打开 `chrome://extensions`,开启「开发者模式」
3. 「加载已解压的扩展程序」→ 选择 `dist/` 目录
4. 改了 `manifest.json` / html / icons 后,需在扩展页点刷新重新加载

## 三端架构

扩展运行在三个相互隔离的上下文中,通过统一的类型安全消息层通信:

```
src/
├── shared/        # 三端共享:消息契约(types.ts)+ 类型安全 RPC(messaging.ts)
├── background/    # Service Worker:消息路由、sidePanel 行为、DNR 动态规则
├── content/       # 注入 mp.weixin.qq.com 编辑页:浮动按钮 + 读写正文 DOM
└── sidepanel/     # React 应用:store.ts(MobX)+ features/*.tsx(功能卡片)
```

**消息链路示例**:

```
浮动按钮点击 → content: sendToBackground("OPEN_SIDE_PANEL")
            → background: chrome.sidePanel.open()

侧边栏打开   → sidepanel: sendToActiveTab("GET_EDITOR_TEXT")
            → content: 读取 #ueditor_0 iframe 正文 + #title
            → sidepanel: MobX store 计算字数 → antd 卡片展示
```

## 详细文档

实现功能或修改代码前,请参考:

- **编码规范** → `.claude/rules/coding-style.md`
- **消息层约定(最关键)** → `.claude/rules/messaging.md`
- **构建与加载** → `.claude/rules/build-and-load.md`
- **系统架构** → `docs/reference/architecture.md`
- **新增功能扩展指南** → `docs/reference/extending.md`
- **AI 写作模块设计稿(0.2.0 规划)** → `docs/ai-design.md`
