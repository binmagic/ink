// esbuild 多入口构建脚本
// 每个运行上下文(background SW / content script / side panel)各打一个 bundle,
// 并把 manifest、html、icons 拷贝到 dist。支持 --watch 热构建。
import * as esbuild from "esbuild";
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, "src");
const DIST = path.join(__dirname, "dist");
const watch = process.argv.includes("--watch");

const entryPoints = {
  "background": path.join(SRC, "background/index.ts"),
  "content": path.join(SRC, "content/index.ts"),
  "sidepanel": path.join(SRC, "sidepanel/main.tsx"),
};

/** 把静态资源拷到 dist。每次构建结束后调用。 */
async function copyStatic() {
  await mkdir(DIST, { recursive: true });
  // manifest
  await copyFile(path.join(SRC, "manifest.json"), path.join(DIST, "manifest.json"));
  // side panel html
  await copyFile(path.join(SRC, "sidepanel/index.html"), path.join(DIST, "sidepanel.html"));
  // icons
  const iconSrc = path.join(__dirname, "assets/icons");
  if (existsSync(iconSrc)) {
    const iconDist = path.join(DIST, "icons");
    await mkdir(iconDist, { recursive: true });
    for (const f of await readdir(iconSrc)) {
      await copyFile(path.join(iconSrc, f), path.join(iconDist, f));
    }
  }
}

const copyPlugin = {
  name: "copy-static",
  setup(build) {
    build.onEnd(async (result) => {
      await copyStatic();
      const stamp = new Date().toISOString().slice(11, 19);
      const errs = result.errors.length;
      console.log(`[${stamp}] build ${errs ? `FAILED (${errs} errors)` : "ok"} → dist/`);
    });
  },
};

/** @type {import('esbuild').BuildOptions} */
const common = {
  entryPoints,
  outdir: DIST,
  bundle: true,
  format: "esm",
  target: ["chrome95"],
  jsx: "automatic",
  sourcemap: watch ? "inline" : false,
  minify: !watch,
  logLevel: "silent",
  define: {
    "process.env.NODE_ENV": watch ? '"development"' : '"production"',
  },
  plugins: [copyPlugin],
};

if (watch) {
  const ctx = await esbuild.context(common);
  await ctx.watch();
  console.log("watching for changes… (Ctrl+C to stop)");
} else {
  await esbuild.build(common);
}
