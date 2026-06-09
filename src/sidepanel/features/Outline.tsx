// 目录大纲:向 content 请求正文 h1-h3 标题树,点击项滚动定位到编辑器对应位置。
// 自管理本地状态(不进 editorStore),用 sendToActiveTab 直接与 content 通信。
import { useEffect, useState } from "react";
import { Card, List, Button, Empty } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { sendToActiveTab } from "../../shared/messaging";
import type { OutlineItem } from "../../shared/types";

export function Outline() {
  const [items, setItems] = useState<OutlineItem[]>([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await sendToActiveTab("GET_OUTLINE", undefined);
      setItems(res.items);
    } catch (err) {
      console.error("[outline] load failed:", err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function jump(anchorId: string) {
    try {
      await sendToActiveTab("SCROLL_TO_ANCHOR", { anchorId });
    } catch (err) {
      console.error("[outline] scroll failed:", err);
    }
  }

  return (
    <Card
      title="目录大纲"
      size="small"
      extra={
        <Button type="text" icon={<ReloadOutlined />} loading={loading} onClick={load}>
          刷新
        </Button>
      }
    >
      {items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="未检测到标题(h1-h3)" />
      ) : (
        <List
          size="small"
          dataSource={items}
          renderItem={(it) => (
            <List.Item
              style={{ paddingLeft: (it.level - 1) * 16, cursor: "pointer" }}
              onClick={() => jump(it.anchorId)}
            >
              <span style={{ color: it.level === 1 ? "#1677ff" : "#555" }}>{it.text}</span>
            </List.Item>
          )}
        />
      )}
    </Card>
  );
}
