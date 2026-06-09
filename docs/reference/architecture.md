# 系统架构

InkTools 是 Chrome MV3 扩展,运行在三个相互隔离的上下文中,通过 `src/shared/` 的类型安全消息层通信。

## 上下文隔离模型与数据流

```
┌──────────────────┐  OPEN_SIDE_PANEL   ┌──────────────────┐
│  content script  │ ─────────────────> │  Service Worker  │
│  (mp.weixin编辑页)│                    │  (background)    │
│  浮动按钮+读写DOM │ <───────────────── │  路由/sidePanel  │──> DNR 改 Referer
└──────────────────┘   sidePanel.open    │  /DNR 规则       │   (mmbiz.qpic.cn)
        ▲                                 └──────────────────┘
        │ GET_EDITOR_TEXT / GET_OUTLINE
        │ SCROLL_TO_ANCHOR / APPLY_FORMAT
        ▼
┌──────────────────┐
│  side panel      │  React18 + MobX + antd
│  features/*.tsx  │  store.ts 计算派生数据
└──────────────────┘
```

三端 console 相互隔离:background 的日志在扩展页的 Service Worker DevTools;content 的日志在目标网页 DevTools;sidepanel 的日志在侧边栏自身的 DevTools。

## 模块清单

### src/shared/ — 三端共享
- `types.ts` — `MessageMap` 消息契约表 + 数据类型(`EditorText`/`OutlineItem`/`FormatTemplate`/`Envelope`)。
- `messaging.ts` — 类型安全 RPC:`sendToBackground` / `sendToTab` / `sendToActiveTab` / `onMessage` / `Handler`。详见 `.claude/rules/messaging.md`。

### src/background/ — Service Worker
- `index.ts` — 入口:`sidePanel.setPanelBehavior({ openPanelOnActionClick: true })`(点工具栏图标即开侧边栏)、`onInstalled` 时装 DNR 规则、`onMessage` 路由 `OPEN_SIDE_PANEL`。
- `dnr-rules.ts` — `installDnrRules()`:declarativeNetRequest 动态规则,把 `mmbiz.qpic.cn` 图片请求的 `Referer` 改为 `https://mp.weixin.qq.com/`,绕开微信图床防盗链(MV3 规范做法,替代已废弃的 blocking webRequest)。幂等:先按 id 移除再添加。

### src/content/ — 注入公众号编辑页
- `index.ts` — 注入浮动启动按钮(`injectLauncher`,防重复注入);响应 sidepanel 的读写消息。
  - `getEditorBody()` —— **所有 DOM 读写的统一入口**:优先 `#ueditor_0` iframe 的 body,兜底 `[contenteditable="true"]`。
  - `readEditorText()` / `readTitle()` / `buildOutline()`(给 h1-h3 打锚点)/ `scrollToAnchor()` / `applyFormat()`(`FORMAT_STYLES` 三套模板)。

### src/sidepanel/ — React 应用
- `main.tsx` — `createRoot` + `<StrictMode>` 挂载 `App`。
- `App.tsx` — antd `Layout`,`<ConfigProvider locale={zhCN}>`,挂载所有 feature 卡片。
- `store.ts` — `EditorStore`(MobX,单例 `editorStore`):持有 `title/text/html`,getter 派生 `wordCount`(中文按字符+英文按单词)/`charCount`/`charCountNoSpace`/`readingMinutes`;`refresh()` 向活动 tab 拉正文。
- `features/*.tsx` — 各功能卡片(见下表)。

## 现有功能与消息

| 功能 | 文件 | 状态来源 | 用到的消息 |
|---|---|---|---|
| 字数统计 | `WordCount.tsx` | `editorStore`(observer) | `GET_EDITOR_TEXT`(经 store.refresh) |
| 标题评分 | `TitleScore.tsx` | `editorStore` | 同上 |
| 排版体检 | `Inspector.tsx` | — | — |
| 目录大纲 | `Outline.tsx` | 局部 `useState` | `GET_OUTLINE` / `SCROLL_TO_ANCHOR` |
| 一键排版 | `AutoFormat.tsx` | 局部 | `APPLY_FORMAT` |
| Markdown 导出 | `MarkdownExport.tsx` | `editorStore`(html) | `GET_EDITOR_TEXT` |

## manifest 关键点

- `manifest_version: 3`,`minimum_chrome_version: 114`(Side Panel)。
- `background.service_worker` + `type: module`(产物为 ESM)。
- `side_panel.default_path: sidepanel.html`。
- content script 匹配 `https://mp.weixin.qq.com/*`,`run_at: document_idle`。
- `permissions`: `sidePanel` / `tabs` / `storage` / `declarativeNetRequest`。
- `host_permissions`: `mp.weixin.qq.com` / `mmbiz.qpic.cn`。

## 未来扩展

`docs/ai-design.md` 为 0.2.0 AI 写作模块设计稿:BYOK(用户自带 key)、OpenAI 兼容协议、调用集中在 Service Worker、流式输出走 `chrome.runtime.connect` 长连接 Port。实现时遵循其分模块方案。
