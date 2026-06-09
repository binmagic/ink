# 消息层约定(本项目最关键的约定)

三端(background / content / sidepanel)的所有通信**只走** `src/shared/messaging.ts`,以 `src/shared/types.ts` 的 `MessageMap` 为单一契约源。禁止在业务代码里散落裸 `chrome.runtime.sendMessage` / `chrome.tabs.sendMessage` 与手写 type 字符串。

## 核心:MessageMap 契约表

`shared/types.ts` 里的 `MessageMap` 是一张表:key = 消息 type,value = `{ req, res }`(请求与响应的形状)。收发两端都引用它,在编译期对齐 type 与 payload/response。

```ts
export interface MessageMap {
  OPEN_SIDE_PANEL: { req: void; res: { ok: boolean } };
  GET_EDITOR_TEXT: { req: void; res: EditorText };
  GET_OUTLINE:     { req: void; res: { items: OutlineItem[] } };
  SCROLL_TO_ANCHOR:{ req: { anchorId: string }; res: { ok: boolean } };
  APPLY_FORMAT:    { req: { template: FormatTemplate }; res: { ok: boolean; applied: number } };
}
```

## 新增一条消息的标准流程

1. **加契约**:在 `MessageMap` 追加一项 `NEW_MSG: { req: ...; res: ... }`。需要复杂类型时,先在 `types.ts` 定义 `interface`。
2. **发送端**:用对应的发送函数,自动获得类型约束:
   - `sendToBackground(type, payload)` —— content/sidepanel → background
   - `sendToTab(tabId, type, payload)` —— 已知 tabId 时 → 该 tab 的 content
   - `sendToActiveTab(type, payload)` —— sidepanel 常用,自动取当前活动 tab → content
3. **接收端**:在该消息**应该被处理的那个上下文**里,用 `onMessage({ NEW_MSG: (payload, sender) => res })` 注册 handler。

## 各端职责边界

- **background**:开侧边栏(`OPEN_SIDE_PANEL`)、跨 tab 协调、(未来)集中持有密钥并发起外部请求。content/sidepanel 不直接持有敏感凭据——见 `docs/ai-design.md` 的"后台集中鉴权"模式。
- **content**:唯一读写公众号编辑页 DOM 的地方(`GET_EDITOR_TEXT`、`GET_OUTLINE`、`SCROLL_TO_ANCHOR`、`APPLY_FORMAT`)。所有 DOM 访问统一经 `getEditorBody()` 入口,不要散落选择器。
- **sidepanel**:UI 与状态(MobX),通过 `sendToActiveTab` 向 content 取数/下发操作。

## 注意事项

- handler **可返回 Promise**:`onMessage` 内部已 `Promise.resolve(...)` 并 `return true` 保活消息通道,无需自己处理。
- handler 抛错时 `onMessage` 会 `console.error("[messaging] ...")` 并回 `undefined`,发送端需对 `undefined`/reject 容错。
- 不关心的消息 handler 不注册即可——`onMessage` 对未注册的 type 直接放行给其他监听器。
