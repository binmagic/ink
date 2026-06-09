# 构建与加载

## 构建脚本(build.mjs)

esbuild 多入口,三个运行上下文各打一个 bundle:

```js
entryPoints = {
  "background": "src/background/index.ts",
  "content":    "src/content/index.ts",
  "sidepanel":  "src/sidepanel/main.tsx",
}
```

- `format: "esm"`、`target: chrome95`、`bundle: true`、`jsx: automatic`。
- `copyPlugin` 在每次构建结束后调用 `copyStatic()`,把 `manifest.json`、`sidepanel/index.html`(→ `dist/sidepanel.html`)、`assets/icons/*` 拷到 `dist/`。
- watch 模式:`sourcemap: "inline"` + 不 minify + `NODE_ENV=development`;生产:无 sourcemap + minify。

## 命令

```bash
npm run dev        # esbuild watch,改 TS/TSX 自动重建到 dist/
npm run build      # 生产构建
npm run typecheck  # tsc --noEmit
```

**提交前必过 `npm run typecheck` 与 `npm run build`**(对齐 `docs/ai-design.md` 的验收标准)。

## 改了什么 → 要做什么

- 改 **TS/TSX**:watch 下自动重建;一次性构建跑 `npm run build`。
- 改 **manifest.json / sidepanel/index.html / assets/icons**:这些是静态拷贝,需重新构建触发 `copyStatic()`,然后在 `chrome://extensions` 点插件卡片的刷新按钮重新加载。
- **新增一个运行入口**(很少见):必须在 `build.mjs` 的 `entryPoints` 同步加一项,并在 `manifest.json` 里引用对应产物。
- 新增 npm 依赖:用确定版本,优先成熟、活跃维护的包。

## 加载 / 刷新

1. `npm run build`(或 `npm run dev` 保持 watch)
2. `chrome://extensions` → 开发者模式 → 「加载已解压的扩展程序」→ 选 `dist/`
3. 之后每次重建,回到扩展页点该插件的刷新按钮;改 manifest 必须重新加载。

## 产物结构(dist/)

```
dist/
├── manifest.json
├── background.js     # Service Worker
├── content.js        # content script
├── sidepanel.js      # React 应用 bundle
├── sidepanel.html
└── icons/
```

`dist/` 与 `node_modules/` 已在 `.gitignore` 中,不提交。
