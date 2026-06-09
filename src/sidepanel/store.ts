// MobX store:持有编辑器文本与派生的统计数据。
// makeAutoObservable 让字段可观察、getter 成为 computed,组件用 observer 自动重渲染。
import { makeAutoObservable, runInAction } from "mobx";
import { sendToTab } from "../shared/messaging";

export class EditorStore {
  title = "";
  text = "";
  html = "";
  loading = false;
  error = "";

  constructor() {
    makeAutoObservable(this);
  }

  /** 中文按字符计,英文按单词计的混合字数 */
  get wordCount(): number {
    if (!this.text) return 0;
    const cjk = this.text.match(/[一-龥]/g)?.length ?? 0;
    const words = this.text.replace(/[一-龥]/g, " ").match(/[A-Za-z0-9]+/g)?.length ?? 0;
    return cjk + words;
  }

  /** 总字符数(含空格) */
  get charCount(): number {
    return this.text.length;
  }

  /** 不含空白的字符数 */
  get charCountNoSpace(): number {
    return this.text.replace(/\s/g, "").length;
  }

  /** 估算阅读时长(分钟),按每分钟 400 字 */
  get readingMinutes(): number {
    return Math.max(1, Math.ceil(this.wordCount / 400));
  }

  /** 向当前活动标签页的 content script 拉取正文 */
  async refresh(): Promise<void> {
    this.loading = true;
    this.error = "";
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error("未找到活动标签页");
      const res = await sendToTab(tab.id, "GET_EDITOR_TEXT", undefined);
      runInAction(() => {
        this.title = res.title;
        this.text = res.text;
        this.html = res.html;
      });
    } catch (err) {
      runInAction(() => {
        this.error = "无法读取编辑器内容,请确认当前页是公众号文章编辑页";
      });
      console.error("[sidepanel] refresh failed:", err);
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }
}

export const editorStore = new EditorStore();
