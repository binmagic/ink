// declarativeNetRequest 动态规则。
// 正当用途:微信图床 mmbiz.qpic.cn 对图片做了防盗链(校验 Referer),
// 在扩展内预览/处理这些图片时需要把 Referer 改成允许的来源,否则返回 403。
// 用 DNR 动态规则在请求发出前改写 Referer,符合 MV3 规范(不再用已废弃的 blocking webRequest)。

const REFERER_RULE_ID = 1;

/** 注册/刷新动态规则。幂等:先按 id 移除旧规则再添加。 */
export async function installDnrRules(): Promise<void> {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [REFERER_RULE_ID],
    addRules: [
      {
        id: REFERER_RULE_ID,
        priority: 1,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.MODIFY_HEADERS,
          requestHeaders: [
            {
              header: "Referer",
              operation: chrome.declarativeNetRequest.HeaderOperation.SET,
              value: "https://mp.weixin.qq.com/",
            },
          ],
        },
        condition: {
          urlFilter: "||mmbiz.qpic.cn",
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.IMAGE],
        },
      },
    ],
  });
}
