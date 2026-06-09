// 侧边栏根组件:antd 布局 + 功能区。新功能往 features/ 加,在这里挂载即可。
import { useEffect } from "react";
import { ConfigProvider, Layout, Typography, Space, theme } from "antd";
import zhCN from "antd/locale/zh_CN";
import { WordCount } from "./features/WordCount";
import { TitleScore } from "./features/TitleScore";
import { Inspector } from "./features/Inspector";
import { Outline } from "./features/Outline";
import { AutoFormat } from "./features/AutoFormat";
import { MarkdownExport } from "./features/MarkdownExport";
import { editorStore } from "./store";

const { Header, Content } = Layout;
const { Title } = Typography;

export function App() {
  // 打开侧边栏即拉取一次正文
  useEffect(() => {
    editorStore.refresh();
  }, []);

  return (
    <ConfigProvider locale={zhCN} theme={{ algorithm: theme.defaultAlgorithm }}>
      <Layout style={{ height: "100vh" }}>
        <Header style={{ background: "#fff", padding: "0 16px", borderBottom: "1px solid #f0f0f0" }}>
          <Title level={5} style={{ margin: 0, lineHeight: "64px" }}>
            InkTools · 公众号编辑助手
          </Title>
        </Header>
        <Content style={{ padding: 16, overflow: "auto" }}>
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <WordCount />
            <TitleScore />
            <Inspector />
            <Outline />
            <AutoFormat />
            <MarkdownExport />
            {/* TODO: 第二梯队(需图片库)—— 长图、二维码、图片处理 */}
            {/* TODO: 第三梯队(需后端/AI)—— AI 写作、文章采集 */}
          </Space>
        </Content>
      </Layout>
    </ConfigProvider>
  );
}
