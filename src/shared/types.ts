// 共享消息类型定义。content / background / sidepanel 三端都引用这里,
// 保证消息 type 与 payload/response 形状在编译期对齐。

/** 编辑器正文文本统计的原始数据 */
export interface EditorText {
  /** 纯文本正文(已去除多余空白) */
  text: string;
  /** 文章标题 */
  title: string;
  /** 正文原始 HTML(用于 Markdown 导出) */
  html: string;
}

/** 目录大纲的单个节点 */
export interface OutlineItem {
  /** 标题层级 1-3 */
  level: number;
  /** 标题文本 */
  text: string;
  /** content 注入的锚点 id,用于点击滚动定位 */
  anchorId: string;
}

/** 一键排版的样式模板标识 */
export type FormatTemplate = "clean" | "elegant" | "compact";

/**
 * 所有消息的契约表:key = 消息 type,value = { req, res }。
 * 新增消息只需在此追加一项,收发两端会自动获得类型约束。
 */
export interface MessageMap {
  /** sidepanel/content → background:请求打开侧边栏 */
  OPEN_SIDE_PANEL: { req: void; res: { ok: boolean } };
  /** sidepanel → content:读取当前编辑器正文 */
  GET_EDITOR_TEXT: { req: void; res: EditorText };
  /** sidepanel → content:读取正文标题树生成目录 */
  GET_OUTLINE: { req: void; res: { items: OutlineItem[] } };
  /** sidepanel → content:滚动定位到指定锚点 */
  SCROLL_TO_ANCHOR: { req: { anchorId: string }; res: { ok: boolean } };
  /** sidepanel → content:对正文套用排版样式模板(写回 DOM) */
  APPLY_FORMAT: { req: { template: FormatTemplate }; res: { ok: boolean; applied: number } };
}

export type MessageType = keyof MessageMap;

/** 线缆上传输的消息信封 */
export interface Envelope<T extends MessageType = MessageType> {
  type: T;
  payload: MessageMap[T]["req"];
}
