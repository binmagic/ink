# 扩展指南

## 加一个新侧边栏功能(端到端)

以现有 `Outline.tsx` 为范例,标准四步:

### 1. 定义消息契约(如需读写编辑页)
在 `src/shared/types.ts` 的 `MessageMap` 加一项,复杂数据先定义 `interface`:

```ts
// types.ts
export interface MyData { /* ... */ }

export interface MessageMap {
  // ...existing
  GET_MY_DATA: { req: void; res: { data: MyData } };
}
```

### 2. content 端实现 handler
在 `src/content/index.ts` 的 `onMessage({...})` 注册,DOM 访问复用 `getEditorBody()`:

```ts
onMessage({
  // ...existing
  GET_MY_DATA: () => ({ data: readMyData() }),
});
```

### 3. 写 feature 组件
在 `src/sidepanel/features/MyFeature.tsx`:
- 局部数据用 `useState` + `sendToActiveTab("GET_MY_DATA", undefined)`(见 `Outline.tsx`)。
- 若数据应跨功能共享(如正文文本),改为加到 `editorStore` 并用 `observer` 包裹组件(见 `WordCount.tsx`)。
- UI 用 `<Card size="small" title=... extra={刷新按钮}>`,空态 `<Empty>`,错误 `<Alert>`。

### 4. 挂载
在 `src/sidepanel/App.tsx` 的 `<Space>` 内引入 `<MyFeature />`。

无新增运行入口时,`build.mjs` 不用改——esbuild 会自动打进 `sidepanel` bundle。

## 状态归属:store vs 局部

- **进 `editorStore`**:正文文本及其派生统计、多个功能共用的数据。用 getter 表达派生值(自动成为 MobX computed),组件 `observer` 化。
- **用局部 `useState`**:只服务单个功能、不被别处消费的数据(如目录列表、一次性操作结果)。

## 复用,不要重造

- 读写公众号 DOM 一律经 `getEditorBody()`,不要在新功能里另写选择器。
- 三端通信只用 `shared/messaging.ts` 的发送/接收函数,不写裸 `chrome.runtime.*`。
- 标题/正文读取已有 `readTitle()` / `readEditorText()`,优先复用或扩展。

## 涉及外部网络请求时

参考 `docs/ai-design.md`:请求集中在 Service Worker 发起,敏感凭据只存 `chrome.storage.local` 且只被 background 读取;流式场景用 `chrome.runtime.connect` 长连接 Port 而非一问一答的 `sendMessage`。
