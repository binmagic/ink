// 一键排版:对正文段落/标题套用样式模板(写回编辑器 DOM)。
// 这是首个"写"方向功能,通过 APPLY_FORMAT 消息让 content 修改正文内联样式。
import { useState } from "react";
import { Card, Button, Radio, Space, Typography, message } from "antd";
import { FormatPainterOutlined } from "@ant-design/icons";
import { sendToActiveTab } from "../../shared/messaging";
import type { FormatTemplate } from "../../shared/types";

const { Text } = Typography;

const TEMPLATES: { value: FormatTemplate; label: string; desc: string }[] = [
  { value: "clean", label: "清爽", desc: "行距 1.75,16px,适合大多数文章" },
  { value: "elegant", label: "雅致", desc: "行距 2,标题居中,字间距加宽" },
  { value: "compact", label: "紧凑", desc: "行距 1.6,15px,信息密度高" },
];

export function AutoFormat() {
  const [template, setTemplate] = useState<FormatTemplate>("clean");
  const [loading, setLoading] = useState(false);

  async function apply() {
    setLoading(true);
    try {
      const res = await sendToActiveTab("APPLY_FORMAT", { template });
      if (res.ok) {
        message.success(`已对 ${res.applied} 个元素套用「${template}」排版`);
      } else {
        message.warning("未找到可排版的正文,请确认在编辑页");
      }
    } catch (err) {
      console.error("[autoformat] apply failed:", err);
      message.error("排版失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card title="一键排版" size="small">
      <Space direction="vertical" style={{ width: "100%" }} size={12}>
        <Radio.Group
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          style={{ display: "flex", flexDirection: "column", gap: 8 }}
        >
          {TEMPLATES.map((t) => (
            <Radio key={t.value} value={t.value}>
              {t.label}
              <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                {t.desc}
              </Text>
            </Radio>
          ))}
        </Radio.Group>
        <Button
          type="primary"
          icon={<FormatPainterOutlined />}
          loading={loading}
          onClick={apply}
          block
        >
          套用排版
        </Button>
        <Text type="secondary" style={{ fontSize: 12 }}>
          样式以内联形式写入正文,可在编辑器中撤销 (Ctrl+Z)
        </Text>
      </Space>
    </Card>
  );
}
