// 排版体检:扫正文纯文本,检测常见排版/格式问题,列出清单。纯前端规则,不依赖后端。
import { observer } from "mobx-react-lite";
import { Card, List, Tag, Result } from "antd";
import { editorStore } from "../store";

interface Issue {
  type: string;
  count: number;
  sample?: string;
}

/** 对正文做规则体检,返回问题列表 */
function inspect(text: string): Issue[] {
  const issues: Issue[] = [];

  // 中英文之间缺空格(如「使用React开发」)
  const noSpaceCJKEn = text.match(/[一-龥][A-Za-z]|[A-Za-z][一-龥]/g);
  if (noSpaceCJKEn?.length) {
    issues.push({ type: "中英文之间建议加空格", count: noSpaceCJKEn.length, sample: noSpaceCJKEn[0] });
  }

  // 重复标点(如「。。」「!!」)
  const dupPunct = text.match(/([。,!?;:、])\1+/g);
  if (dupPunct?.length) {
    issues.push({ type: "重复标点", count: dupPunct.length, sample: dupPunct[0] });
  }

  // 半角标点混入中文(如「中文,」用了半角逗号)
  const halfWidth = text.match(/[一-龥][,.!?;:]/g);
  if (halfWidth?.length) {
    issues.push({ type: "中文里混用半角标点", count: halfWidth.length, sample: halfWidth[0] });
  }

  // 连续多个空格
  const multiSpace = text.match(/ {2,}/g);
  if (multiSpace?.length) {
    issues.push({ type: "连续多余空格", count: multiSpace.length });
  }

  // 段落过长(单段超过 120 字,按句号粗分)
  const longSentences = text.split(/[。!?]/).filter((s) => [...s].length > 120);
  if (longSentences.length) {
    issues.push({ type: "长句偏多(>120 字)", count: longSentences.length });
  }

  return issues;
}

export const Inspector = observer(() => {
  const text = editorStore.text;
  const issues = text ? inspect(text) : [];

  return (
    <Card title="排版体检" size="small">
      {!text ? (
        <Result icon={<span />} subTitle="未读取到正文,点上方刷新" />
      ) : issues.length === 0 ? (
        <Result status="success" subTitle="未发现明显排版问题 👍" />
      ) : (
        <List
          size="small"
          dataSource={issues}
          renderItem={(it) => (
            <List.Item>
              <Tag color="orange">{it.count}</Tag>
              <span style={{ flex: 1 }}>{it.type}</span>
              {it.sample && (
                <code style={{ color: "#999", fontSize: 12 }}>{`「${it.sample}」`}</code>
              )}
            </List.Item>
          )}
        />
      )}
    </Card>
  );
});
