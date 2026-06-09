// 第一个功能:字数统计卡片。observer 让 store 的 computed 变化时自动重渲染。
import { observer } from "mobx-react-lite";
import { Card, Statistic, Row, Col, Button, Alert, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { editorStore } from "../store";

const { Paragraph, Text } = Typography;

export const WordCount = observer(() => {
  const s = editorStore;

  return (
    <Card
      title="字数统计"
      size="small"
      extra={
        <Button
          type="text"
          icon={<ReloadOutlined />}
          loading={s.loading}
          onClick={() => s.refresh()}
        >
          刷新
        </Button>
      }
    >
      {s.error ? (
        <Alert type="warning" message={s.error} showIcon />
      ) : (
        <>
          {s.title && (
            <Paragraph type="secondary" ellipsis={{ rows: 1 }} style={{ marginBottom: 12 }}>
              当前文章:<Text strong>{s.title}</Text>
            </Paragraph>
          )}
          <Row gutter={[16, 16]}>
            <Col span={12}>
              <Statistic title="字数" value={s.wordCount} />
            </Col>
            <Col span={12}>
              <Statistic title="阅读时长(分钟)" value={s.readingMinutes} />
            </Col>
            <Col span={12}>
              <Statistic title="字符数(含空格)" value={s.charCount} />
            </Col>
            <Col span={12}>
              <Statistic title="字符数(不含空格)" value={s.charCountNoSpace} />
            </Col>
          </Row>
        </>
      )}
    </Card>
  );
});
