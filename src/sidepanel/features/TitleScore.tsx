// 标题评分:纯规则打分,不依赖后端。读 store.title,给字数/数字/悬念词/emoji 等维度评分。
import { observer } from "mobx-react-lite";
import { Card, Progress, List, Tag, Empty } from "antd";
import { editorStore } from "../store";

interface Rule {
  label: string;
  hit: boolean;
  weight: number;
  tip: string;
}

/** 悬念/疑问类引导词,命中通常更吸引点击 */
const HOOK_WORDS = ["为什么", "如何", "怎么", "竟然", "原来", "终于", "震惊", "揭秘", "盘点", "必看", "千万", "这些", "真相"];

function evaluate(title: string): { score: number; rules: Rule[] } {
  const len = [...title].length;
  const rules: Rule[] = [
    {
      label: "标题长度 (10-30 字)",
      hit: len >= 10 && len <= 30,
      weight: 30,
      tip: len < 10 ? "偏短,可补充信息量" : len > 30 ? "偏长,公众号列表会截断" : "长度合适",
    },
    {
      label: "包含数字",
      hit: /\d/.test(title),
      weight: 20,
      tip: "数字能提升具体感和点击率(如「3 个技巧」)",
    },
    {
      label: "含悬念/疑问引导词",
      hit: HOOK_WORDS.some((w) => title.includes(w)) || title.includes("?") || title.includes("?"),
      weight: 25,
      tip: "如「为什么」「如何」「揭秘」等能制造好奇",
    },
    {
      label: "含 emoji / 符号点缀",
      hit: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|[【】「」|·]/u.test(title),
      weight: 10,
      tip: "适度符号能在信息流里更显眼",
    },
    {
      label: "无标题党风险词",
      hit: !/(必死|震惊全国|不转不是)/.test(title),
      weight: 15,
      tip: "过度夸张词有被平台限流风险",
    },
  ];
  const score = rules.reduce((s, r) => s + (r.hit ? r.weight : 0), 0);
  return { score, rules };
}

export const TitleScore = observer(() => {
  const title = editorStore.title;
  if (!title) {
    return (
      <Card title="标题评分" size="small">
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="未读取到标题" />
      </Card>
    );
  }

  const { score, rules } = evaluate(title);
  const status = score >= 80 ? "success" : score >= 50 ? "normal" : "exception";

  return (
    <Card title="标题评分" size="small">
      <Progress percent={score} status={status} format={(p) => `${p} 分`} />
      <List
        size="small"
        dataSource={rules}
        renderItem={(r) => (
          <List.Item>
            <Tag color={r.hit ? "green" : "default"}>{r.hit ? "✓" : "—"}</Tag>
            <span style={{ flex: 1 }}>{r.label}</span>
            <span style={{ color: "#999", fontSize: 12 }}>{r.tip}</span>
          </List.Item>
        )}
      />
    </Card>
  );
});
