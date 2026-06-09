# InkTools AI 写作模块 — 设计文档

> 状态:设计稿 · 目标版本 0.2.0 · 创建于 2026-06

## 1. 背景与目标

InkTools 已完成第一梯队 6 个纯前端功能(字数统计、标题评分、排版体检、目录大纲、一键排版、Markdown 导出)。本模块进入第三梯队的 **AI 写作**——壹伴付费点中价值最高的一块。

设计原则:
- **API key 用户自带(BYOK)**:不内置任何 key,不建中转后端。用户在设置里填自己的 LLM 接入信息,数据只在「用户浏览器 ↔ 用户填写的 LLM 端点」之间流动。
- **OpenAI 兼容协议**:统一走 `/v1/chat/completions`,一套代码兼容 OpenAI / DeepSeek / Moonshot / 通义 / Claude(经兼容网关)等几乎所有主流服务。
- **调用集中在 Service Worker**:所有 LLM 请求由 background 发起,content/sidepanel 不直接持有 key。复用我们在原插件里观察到的「后台集中鉴权」模式。
- **流式输出走 Port 长连接**:用 `chrome.runtime.connect` 建长连接,token 逐字推送到 UI,边生成边显示。

### 非目标(本期不做)
- 不做多 adapter(只做 OpenAI 兼容协议)
- 不做服务端、不做账号体系、不做计费
- 不做图片生成、不做联网检索

## 2. 功能清单

对标壹伴 AI 写作的能力,本期实现:

| 功能 | 入口 | 输入 | 说明 |
|---|---|---|---|
| **划词改写** | 页内浮动工具条 | 选中正文 | 润色 / 改写 / 扩写 / 缩写 / 翻译,结果可替换选区 |
| **标题生成** | 侧边栏 AI 面板 | 正文 | 根据正文生成 5 个候选标题 |
| **生成摘要** | 侧边栏 AI 面板 | 正文 | 提炼 100 字内摘要 |
| **生成大纲** | 侧边栏 AI 面板 | 主题/正文 | 结构化大纲 |
| **续写** | 侧边栏 AI 面板 | 正文 | 按已有内容续写一段 |
| **自由对话** | 侧边栏 AI 面板 | 用户输入 | 通用写作助手对话 |

## 3. 架构

### 3.1 数据流总览

```
┌─────────────────┐   选中文字 + 动作    ┌──────────────────┐
│ content script  │ ───────────────────> │  Service Worker  │
│  浮动工具条      │   Port: AI_STREAM    │   (background)   │
│                 │ <─────────────────── │                  │
└─────────────────┘   token 流 / done    │  ┌────────────┐  │
                                          │  │ llm-client │──┼──> 用户的 LLM 端点
┌─────────────────┐                       │  │ (OpenAI    │  │   (BYOK, fetch+SSE)
│ sidepanel AI    │ ───────────────────> │  │  兼容)     │  │
│  面板           │   Port: AI_STREAM    │  └────────────┘  │
│                 │ <─────────────────── │                  │
└─────────────────┘   token 流 / done    └──────────────────┘
         │                                         │
         └──── chrome.storage.local (设置) ────────┘
                baseURL / apiKey / model
```

key 只存在 `chrome.storage.local`,只被 Service Worker 读取并放进请求头;content 和 sidepanel 永远拿不到 key 明文。

### 3.2 为什么用 Port 而非 sendMessage

`sendMessage` 是一问一答,拿不到中间流。流式生成需要在一次请求里持续推 token,正好用 `chrome.runtime.connect` 建立的长连接 Port:background 每收到一段 SSE chunk 就 `port.postMessage` 推给 UI,UI 累加渲染。这与原插件在 AI/流式场景用 `connect()` 的做法一致。

## 4. 模块与文件

```
src/
├── shared/
│   ├── types.ts              # 扩展:AISettings, AIAction, AIStreamMsg, AIRequest
│   └── ai-protocol.ts        # 新增:Port 名常量 + 流消息类型守卫
├── background/
│   ├── index.ts              # 扩展:onConnect 处理 AI_STREAM Port
│   ├── llm-client.ts         # 新增:OpenAI 兼容 fetch + SSE 流解析
│   └── prompts.ts            # 新增:各动作的 system/user prompt 模板
├── content/
│   ├── index.ts              # 扩展:监听 selection,挂载浮动工具条
│   └── ai-toolbar.ts         # 新增:浮动工具条 UI + 选区替换逻辑
└── sidepanel/
    ├── features/
    │   ├── AIPanel.tsx        # 新增:标题/摘要/大纲/续写/对话 Tab
    │   └── Settings.tsx       # 新增:baseURL / key / model 配置表单
    ├── ai-store.ts           # 新增:MobX store,管理流式状态与设置
    └── App.tsx               # 挂载 AIPanel + Settings 入口
```

## 5. 关键接口设计

### 5.1 共享类型(shared/types.ts 扩展)

```ts
/** AI 接入设置,存 chrome.storage.local */
export interface AISettings {
  baseURL: string;        // 如 https://api.openai.com/v1
  apiKey: string;
  model: string;          // 如 gpt-4o-mini / deepseek-chat
  temperature: number;    // 默认 0.7
}

/** 划词动作 */
export type AIAction =
  | "polish" | "rewrite" | "expand" | "condense" | "translate"
  | "title" | "summary" | "outline" | "continue" | "chat";

/** UI → background:发起一次 AI 流式请求 */
export interface AIRequest {
  action: AIAction;
  /** 选中文本 / 正文 / 用户输入,按 action 而定 */
  input: string;
  /** 自由对话历史(仅 chat 用) */
  history?: { role: "user" | "assistant"; content: string }[];
}

/** background → UI:流式消息(经 Port) */
export type AIStreamMsg =
  | { kind: "delta"; text: string }      // 增量 token
  | { kind: "done"; full: string }       // 结束,带完整结果
  | { kind: "error"; message: string };  // 出错
```

### 5.2 Port 协议(shared/ai-protocol.ts)

```ts
export const AI_PORT = "inktools-ai-stream";
// UI connect 后,首条 postMessage 发 AIRequest;
// background 持续回 AIStreamMsg,直到 done/error 后断开。
```

### 5.3 LLM 客户端(background/llm-client.ts)

核心职责:拼 OpenAI 兼容请求体、带 `stream: true`、用 `fetch` + `ReadableStream` 解析 SSE,逐块回调。

```ts
export async function* streamChat(
  settings: AISettings,
  messages: { role: string; content: string }[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  const res = await fetch(`${settings.baseURL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      messages,
      temperature: settings.temperature,
      stream: true,
    }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`LLM ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    // 按 SSE 行解析 data: {...},抽取 choices[0].delta.content
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch { /* 跳过不完整行 */ }
    }
  }
}
```

### 5.4 background Port 处理(background/index.ts 扩展)

```ts
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== AI_PORT) return;
  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());

  port.onMessage.addListener(async (req: AIRequest) => {
    try {
      const settings = await loadSettings();         // 从 storage 读
      if (!settings.apiKey) throw new Error("未配置 API Key");
      const messages = buildMessages(req);            // prompts.ts
      let full = "";
      for await (const delta of streamChat(settings, messages, controller.signal)) {
        full += delta;
        port.postMessage({ kind: "delta", text: delta } satisfies AIStreamMsg);
      }
      port.postMessage({ kind: "done", full } satisfies AIStreamMsg);
    } catch (err) {
      port.postMessage({ kind: "error", message: String(err) } satisfies AIStreamMsg);
    }
  });
});
```

### 5.5 Prompt 模板(background/prompts.ts)

每个 action 一组 system + user 模板。示例:

```ts
const SYSTEM: Record<AIAction, string> = {
  polish:   "你是中文公众号编辑,在不改变原意的前提下润色文字,使其更流畅自然。只返回润色后的文本。",
  rewrite:  "你是中文公众号编辑,改写以下文字,保持原意但换一种表达。只返回改写后的文本。",
  expand:   "你是中文公众号编辑,在保持风格一致的前提下扩写以下文字。只返回扩写后的文本。",
  condense: "你是中文公众号编辑,精简以下文字,保留核心信息。只返回精简后的文本。",
  translate:"你是专业译者,将以下中文翻译为地道英文(或英文译为中文)。只返回译文。",
  title:    "你是公众号标题专家,根据正文生成 5 个吸引点击但不标题党的标题,每行一个。",
  summary:  "你是编辑,用 100 字以内概括以下正文核心观点。",
  outline:  "你是写作助手,根据主题/正文生成结构化大纲(markdown 列表)。",
  continue: "你是公众号作者,承接以下正文续写一段,保持语气连贯。只返回续写内容。",
  chat:     "你是专业的中文写作助手,帮助用户完成公众号写作相关任务。",
};
```

### 5.6 划词工具条(content/ai-toolbar.ts)

- 监听 `mouseup`/`selectionchange`,当编辑器内有非空选区时,在选区附近 `position: fixed` 浮出一个小工具条(润色/改写/扩写/翻译)。
- 点击动作 → `chrome.runtime.connect({name: AI_PORT})` → postMessage 一个 `AIRequest{action, input: 选中文本}`。
- 流式结果先在工具条下方的浮层里逐字显示;用户点「替换」则用结果覆盖选区(`range.deleteContents()` + 插入文本节点),点「插入下方」则在选区后插入。
- 失焦或点击空白处收起工具条。

### 5.7 侧边栏 AI 面板与 store(sidepanel/ai-store.ts)

```ts
class AIStore {
  settings: AISettings = { baseURL: "", apiKey: "", model: "", temperature: 0.7 };
  streaming = false;
  output = "";          // 当前流式累加结果
  error = "";

  // connect Port、发请求、把 delta 累加到 output、done 后落定
  run(req: AIRequest) { /* connect + onMessage 累加 */ }
  stop() { /* port.disconnect() 触发 background abort */ }

  loadSettings() / saveSettings() // chrome.storage.local
}
```

`AIPanel.tsx`:antd `Tabs`,每个标签是一个动作(标题/摘要/大纲/续写/对话),点按钮调 `aiStore.run(...)`,用 `observer` 实时渲染 `aiStore.output`。
`Settings.tsx`:表单填 baseURL/key/model,key 用 `Input.Password`,保存到 storage。面板检测到未配置时引导去设置。

## 6. manifest 变更

```jsonc
// host_permissions 增加:允许 fetch 任意用户填写的 LLM 端点
"host_permissions": [
  "https://mp.weixin.qq.com/*",
  "https://mmbiz.qpic.cn/*",
  "<all_urls>"          // BYOK 端点不可预知,需放开;在 README 中说明原因
]
```

> 安全说明:`<all_urls>` 是为了让 Service Worker 能请求用户自填的任意 LLM 端点。key 仅存本地、仅 SW 使用、不上报任何第三方。README 中明示数据流向。

## 7. 安全与隐私

- **key 存储**:仅 `chrome.storage.local`(不同步)。不写日志、不进 content/sidepanel 上下文明文。
- **数据流向**:正文/选区文本仅发往用户自填的 LLM 端点。不经过任何 InkTools 服务器(本就没有)。
- **可中断**:Port 断开即 `AbortController.abort()`,停止计费中的请求。
- **错误兜底**:401/403 提示「检查 key」;网络错误提示重试;不吞错。
- **README 披露**:明确写明 BYOK、数据只去用户端点、`<all_urls>` 的用途。

## 8. 实现步骤(建议顺序)

1. **设置闭环**:`AISettings` 类型 + `Settings.tsx` + storage 读写。先能存能读。
2. **LLM 客户端**:`llm-client.ts` 的 `streamChat`,用一个临时按钮验证能流式拿到 token。
3. **Port 链路**:`ai-protocol.ts` + background `onConnect` + `ai-store.ts` 的 `run/stop`。
4. **侧边栏面板**:`AIPanel.tsx` 五个动作 Tab,跑通「正文→标题/摘要/大纲/续写/对话」。
5. **划词工具条**:`ai-toolbar.ts`,选区检测 + 浮条 + 流式浮层 + 替换/插入。
6. **打磨**:加载态、错误态、中断按钮、空配置引导。

## 9. 验收标准

- 设置里填入任一 OpenAI 兼容服务(如 DeepSeek)的 baseURL+key+model,保存后侧边栏不再提示未配置。
- 侧边栏点「生成标题」,正文非空时 1-2 秒内开始**逐字**出现 5 个标题。
- 公众号正文选中一段 → 浮条出现 → 点「润色」→ 浮层逐字显示润色结果 → 点「替换」选区内容被替换。
- 生成过程中点「停止」,输出立即停下。
- 未配置 key 时,任何 AI 动作都给出明确的「去设置」引导,不报错崩溃。
- `npm run typecheck` 与 `npm run build` 均通过。

## 10. 后续可扩展(非本期)

- 多 adapter(Claude 原生 / Gemini)
- 提示词自定义与收藏
- 划词结果的多轮调整(「再短一点」)
- 与「标题评分」联动:生成标题后自动打分排序
