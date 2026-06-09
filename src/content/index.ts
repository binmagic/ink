// Content script:注入到公众号编辑页。
// 职责:
// 1. 注入一个浮动按钮,点击 → 请求 background 打开侧边栏
// 2. 响应 sidepanel 的读取/排版消息(读正文、目录、滚动定位、套用样式)
import { onMessage, sendToBackground } from "../shared/messaging";
import type { EditorText, FormatTemplate, OutlineItem } from "../shared/types";

const BUTTON_ID = "inktools-launcher";
const ANCHOR_PREFIX = "inktools-anchor-";

/** 注入浮动启动按钮(避免重复注入) */
function injectLauncher(): void {
  if (document.getElementById(BUTTON_ID)) return;

  const btn = document.createElement("button");
  btn.id = BUTTON_ID;
  btn.type = "button";
  btn.textContent = "Ink";
  btn.title = "打开 InkTools 侧边栏";
  Object.assign(btn.style, {
    position: "fixed",
    right: "20px",
    bottom: "120px",
    zIndex: "9999999",
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    border: "none",
    background: "#1677ff",
    color: "#fff",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
  } satisfies Partial<CSSStyleDeclaration>);

  btn.addEventListener("click", () => {
    sendToBackground("OPEN_SIDE_PANEL", undefined).catch((err) =>
      console.error("[content] open side panel failed:", err),
    );
  });

  document.body.appendChild(btn);
}

/**
 * 获取正文编辑区的根元素。
 * 公众号正文是 #ueditor_0 iframe 内的 body;兜底取 contenteditable。
 * 所有读写功能共用此入口,避免选择器逻辑散落。
 */
function getEditorBody(): HTMLElement | null {
  const frame = document.querySelector<HTMLIFrameElement>("#ueditor_0");
  const body = frame?.contentDocument?.body;
  if (body) return body;
  return document.querySelector<HTMLElement>('[contenteditable="true"]');
}

/** 读取标题文本 */
function readTitle(): string {
  const el =
    document.querySelector<HTMLTextAreaElement>("#title") ??
    document.querySelector<HTMLInputElement>('input[placeholder*="标题"]');
  return el?.value?.trim() ?? "";
}

/** 读取正文:纯文本 + 原始 HTML */
function readEditorText(): EditorText {
  const body = getEditorBody();
  const rawText = body?.innerText ?? "";
  const html = body?.innerHTML ?? "";
  return { title: readTitle(), text: rawText.replace(/\s+/g, " ").trim(), html };
}

/** 扫描正文 h1-h3 生成目录,并给每个标题打上锚点 id */
function buildOutline(): OutlineItem[] {
  const body = getEditorBody();
  if (!body) return [];
  const headings = body.querySelectorAll<HTMLElement>("h1, h2, h3");
  const items: OutlineItem[] = [];
  headings.forEach((h, i) => {
    const text = h.innerText.trim();
    if (!text) return;
    const anchorId = `${ANCHOR_PREFIX}${i}`;
    h.setAttribute("data-inktools-anchor", anchorId);
    items.push({ level: Number(h.tagName.slice(1)), text, anchorId });
  });
  return items;
}

/** 滚动定位到指定锚点 */
function scrollToAnchor(anchorId: string): boolean {
  const body = getEditorBody();
  const target = body?.querySelector<HTMLElement>(`[data-inktools-anchor="${anchorId}"]`);
  if (!target) return false;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  return true;
}

/** 排版样式模板:返回应用到段落/标题的内联样式 */
const FORMAT_STYLES: Record<FormatTemplate, { p: Partial<CSSStyleDeclaration>; h: Partial<CSSStyleDeclaration> }> = {
  clean: {
    p: { lineHeight: "1.75", marginBottom: "16px", fontSize: "16px", color: "#333" },
    h: { fontWeight: "700", margin: "24px 0 12px" },
  },
  elegant: {
    p: { lineHeight: "2", marginBottom: "20px", fontSize: "16px", color: "#3e3e3e", letterSpacing: "0.5px" },
    h: { fontWeight: "700", margin: "28px 0 14px", textAlign: "center", color: "#1f1f1f" },
  },
  compact: {
    p: { lineHeight: "1.6", marginBottom: "10px", fontSize: "15px", color: "#333" },
    h: { fontWeight: "600", margin: "16px 0 8px" },
  },
};

/** 对正文段落与标题套用样式模板,返回被修改的元素数量 */
function applyFormat(template: FormatTemplate): number {
  const body = getEditorBody();
  if (!body) return 0;
  const { p, h } = FORMAT_STYLES[template];
  let count = 0;
  body.querySelectorAll<HTMLElement>("p").forEach((el) => {
    Object.assign(el.style, p);
    count++;
  });
  body.querySelectorAll<HTMLElement>("h1, h2, h3").forEach((el) => {
    Object.assign(el.style, h);
    count++;
  });
  return count;
}

onMessage({
  GET_EDITOR_TEXT: () => readEditorText(),
  GET_OUTLINE: () => ({ items: buildOutline() }),
  SCROLL_TO_ANCHOR: ({ anchorId }) => ({ ok: scrollToAnchor(anchorId) }),
  APPLY_FORMAT: ({ template }) => {
    const applied = applyFormat(template);
    return { ok: applied > 0, applied };
  },
});

// document_idle 注入,但编辑器可能延迟渲染,稍等一拍再注入按钮
if (document.body) {
  injectLauncher();
} else {
  document.addEventListener("DOMContentLoaded", injectLauncher, { once: true });
}
