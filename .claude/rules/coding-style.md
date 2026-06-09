# 编码规范

从本项目现有代码归纳的约定。新增/修改代码时遵循,保持全项目一致。

## TypeScript

- 全程 `strict`,且开启 `noUnusedLocals` / `noUnusedParameters`——不要留未使用的变量与参数。
- 用 `interface` / `type` 显式建模数据形状(见 `shared/types.ts` 的 `EditorText`、`OutlineItem`、`FormatTemplate`)。
- 用 `satisfies` 在保留字面量类型的同时做约束校验(见 `content/index.ts` 注入按钮样式 `satisfies Partial<CSSStyleDeclaration>`)。
- 上下文清晰时用 `auto`(`const`)自动推导,避免冗余类型标注。
- 用 `??` / 可选链兜底取值(见 `readTitle()`、`getEditorBody()`)。

## 命名与文件组织

- 文件名与主要导出一致。React 组件用 PascalCase(`WordCount.tsx` 导出 `WordCount`)。
- 侧边栏每个功能是一个组件,放 `src/sidepanel/features/XXX.tsx`,在 `App.tsx` 挂载。
- bool 变量加 `b`/语义前缀不强制,但布尔语义要清晰(如 `loading`、`streaming`)。
- 共享逻辑下沉到 `shared/`,禁止在三端各写一份。

## 注释

- 每个源文件**顶部一段中文块注释**说明该文件职责(全项目统一风格,务必保留)。
- 关键逻辑/非显而易见的取舍写中文行内注释(如 content 里"document_idle 注入但编辑器延迟渲染"的说明)。
- 杜绝无意义的注释(不要给 `getTitle()` 写 `// 获取标题`)。

## React + MobX

- **跨功能共享的状态**进 `editorStore`(`sidepanel/store.ts`):正文文本与派生统计(`wordCount`、`readingMinutes` 等用 getter 作为 computed)。
- **功能内的局部状态**用 `useState`(见 `Outline.tsx` 自管理 `items`/`loading`,不进 store)。
- 任何**读取 store** 的组件必须用 `observer(...)` 包裹(`mobx-react-lite`),否则不会响应式重渲染。
- store 内**写可观察字段**必须在 `runInAction(() => { ... })` 中进行(尤其 `await` 之后)。
- 入口 `main.tsx` 用 `createRoot` + `<StrictMode>`。

## Ant Design

- 功能区统一用 `<Card size="small" title=... extra=...>` 卡片化,`extra` 放刷新按钮(`ReloadOutlined` + `loading`)。
- 根组件用 `<ConfigProvider locale={zhCN}>` 包裹,保证中文化。
- 空态用 `<Empty>`,错误态用 `<Alert type="warning" showIcon>`,不要静默失败。

## 错误处理

- 三端通信 handler 内部自行 try/catch;`shared/messaging.ts` 的 `onMessage` 已统一兜底并保活异步通道,但业务里仍要处理可预期错误。
- 日志统一加上下文前缀:`console.error("[bg] ...")`、`[content]`、`[sidepanel]`、`[messaging]`、`[outline]` 等。
- 错误要落到 UI 的可读提示(如 store.refresh 失败 → `error` 字段 → `<Alert>`),不要让侧边栏崩溃。
