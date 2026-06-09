// 类型安全的 RPC 消息层。封装 chrome.runtime 的 sendMessage/onMessage,
// 让三端通信都走统一入口,避免散落的裸 chrome.runtime 调用与 type 字符串拼写错误。
import type { Envelope, MessageMap, MessageType } from "./types";

/** 向 background(或任意监听 runtime 消息的上下文)发消息 */
export function sendToBackground<T extends MessageType>(
  type: T,
  payload: MessageMap[T]["req"],
): Promise<MessageMap[T]["res"]> {
  const envelope: Envelope<T> = { type, payload };
  return chrome.runtime.sendMessage(envelope);
}

/** 向指定标签页的 content script 发消息 */
export function sendToTab<T extends MessageType>(
  tabId: number,
  type: T,
  payload: MessageMap[T]["req"],
): Promise<MessageMap[T]["res"]> {
  const envelope: Envelope<T> = { type, payload };
  return chrome.tabs.sendMessage(tabId, envelope);
}

/** 向当前活动标签页的 content script 发消息(side panel 常用) */
export async function sendToActiveTab<T extends MessageType>(
  type: T,
  payload: MessageMap[T]["req"],
): Promise<MessageMap[T]["res"]> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("未找到活动标签页");
  return sendToTab(tab.id, type, payload);
}

/** 单个消息类型的处理器签名 */
export type Handler<T extends MessageType> = (
  payload: MessageMap[T]["req"],
  sender: chrome.runtime.MessageSender,
) => MessageMap[T]["res"] | Promise<MessageMap[T]["res"]>;

/**
 * 注册一组消息处理器,基于 type 字段分发。
 * 返回反注册函数。处理器可返回 Promise,内部统一以异步方式回传(return true 保活通道)。
 */
export function onMessage(handlers: Partial<{ [T in MessageType]: Handler<T> }>): () => void {
  const listener = (
    msg: Envelope,
    sender: chrome.runtime.MessageSender,
    sendResponse: (res: unknown) => void,
  ): boolean | undefined => {
    const handler = handlers[msg.type] as Handler<MessageType> | undefined;
    if (!handler) return; // 不是本端关心的消息,放行给其他监听器

    Promise.resolve(handler(msg.payload, sender))
      .then((res) => sendResponse(res))
      .catch((err) => {
        console.error(`[messaging] handler "${msg.type}" failed:`, err);
        sendResponse(undefined);
      });
    return true; // 异步响应:保持消息通道开启
  };

  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}
