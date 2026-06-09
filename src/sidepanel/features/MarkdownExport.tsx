// 正文转 Markdown 导出:读 store.html,用轻量 HTML→MD 转换,下载 .md 文件。
// 转换器为原创最小实现,覆盖常见标签;复杂结构降级为纯文本,不依赖第三方库。
import { observer } from "mobx-react-lite";
import { Card, Button, Typography, Space } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { editorStore } from "../store";

const { Text } = Typography;

/** 把元素的子节点递归转为 Markdown 内联文本 */
function inlineToMd(node: Node): string {
  let out = "";
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.textContent ?? "";
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const inner = inlineToMd(el);
      switch (el.tagName) {
        case "STRONG":
        case "B":
          out += `**${inner}**`;
          break;
        case "EM":
        case "I":
          out += `*${inner}*`;
          break;
        case "A":
          out += `[${inner}](${el.getAttribute("href") ?? ""})`;
          break;
        case "CODE":
          out += `\`${inner}\``;
          break;
        case "BR":
          out += "\n";
          break;
        case "IMG":
          out += `![](${(el as HTMLImageElement).getAttribute("src") ?? ""})`;
          break;
        default:
          out += inner;
      }
    }
  });
  return out;
}

/** 把正文 HTML 转为 Markdown */
function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];

  doc.body.childNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      const t = node.textContent?.trim();
      if (t) blocks.push(t);
      return;
    }
    const el = node as HTMLElement;
    const inner = inlineToMd(el).trim();
    if (!inner && el.tagName !== "HR") return;

    switch (el.tagName) {
      case "H1":
        blocks.push(`# ${inner}`);
        break;
      case "H2":
        blocks.push(`## ${inner}`);
        break;
      case "H3":
        blocks.push(`### ${inner}`);
        break;
      case "BLOCKQUOTE":
        blocks.push(`> ${inner}`);
        break;
      case "UL":
        el.querySelectorAll("li").forEach((li) => blocks.push(`- ${inlineToMd(li).trim()}`));
        break;
      case "OL":
        el.querySelectorAll("li").forEach((li, i) => blocks.push(`${i + 1}. ${inlineToMd(li).trim()}`));
        break;
      case "HR":
        blocks.push("---");
        break;
      default:
        blocks.push(inner);
    }
  });

  return blocks.join("\n\n");
}

/** 触发浏览器下载 */
function download(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const MarkdownExport = observer(() => {
  const { title, html } = editorStore;

  function handleExport() {
    const body = html ? htmlToMarkdown(html) : "";
    const md = title ? `# ${title}\n\n${body}` : body;
    const name = (title || "article").replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
    download(`${name}.md`, md);
  }

  return (
    <Card title="导出 Markdown" size="small">
      <Space direction="vertical" style={{ width: "100%" }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          将当前正文转为 Markdown 并下载为 .md 文件
        </Text>
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          disabled={!html}
          onClick={handleExport}
          block
        >
          导出当前文章
        </Button>
      </Space>
    </Card>
  );
});
