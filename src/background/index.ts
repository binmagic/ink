// Service Worker 入口:
// 1. 集中消息路由(打开侧边栏)
// 2. 配置点击扩展图标时打开 side panel 的行为
// 3. 启动时注册 DNR 规则
import { onMessage } from "../shared/messaging";
import { installDnrRules } from "./dnr-rules";

// 点击工具栏图标即打开侧边栏(替代默认 popup)
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error("[bg] setPanelBehavior failed:", err));

// 安装/更新时注册动态规则
chrome.runtime.onInstalled.addListener(() => {
  installDnrRules().catch((err) => console.error("[bg] installDnrRules failed:", err));
});

// 消息路由
onMessage({
  OPEN_SIDE_PANEL: async (_payload, sender) => {
    const tabId = sender.tab?.id;
    const windowId = sender.tab?.windowId;
    try {
      // 优先按 tab 打开;某些上下文只有 windowId
      if (tabId !== undefined) {
        await chrome.sidePanel.open({ tabId });
      } else if (windowId !== undefined) {
        await chrome.sidePanel.open({ windowId });
      } else {
        return { ok: false };
      }
      return { ok: true };
    } catch (err) {
      console.error("[bg] sidePanel.open failed:", err);
      return { ok: false };
    }
  },
});
