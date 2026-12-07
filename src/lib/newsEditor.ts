import type { JSONContent } from "@tiptap/react";

const uid = () => crypto.randomUUID();
const markName: Record<string, string> = { strong: "bold", em: "italic", underline: "underline", "strike-through": "strike", code: "code" };
export function portableToEditor(blocks: any[] = []): JSONContent {
  const content: JSONContent[] = [];
  const lists: JSONContent[] = [];
  const toNode = (block: any): JSONContent => {
    const spans = (block.children ?? []).flatMap((span: any) => {
      const marks = (span.marks ?? []).flatMap((name: string) => {
        if (markName[name]) return [{ type: markName[name] }];
        const link = block.markDefs?.find((m: any) => m._key === name && m._type === "link");
        return link ? [{ type: "link", attrs: { href: link.href, target: "_blank", rel: "noopener noreferrer" } }] : [];
      });
      return String(span.text ?? "").split("\n").flatMap((text, i) => [...(i ? [{ type: "hardBreak" }] : []), ...(text ? [{ type: "text", text, marks }] : [])]);
    });
    const paragraph: JSONContent = { type: "paragraph", content: spans };
    if (/^h[1-6]$/.test(block.style)) return { type: "heading", attrs: { level: Number(block.style[1]) }, content: spans };
    return block.style === "blockquote" ? { type: "blockquote", content: [paragraph] } : paragraph;
  };
  for (const block of blocks) {
    if (block._type !== "block") continue;
    const node = toNode(block);
    if (block.listItem) {
      const type = block.listItem === "number" ? "orderedList" : "bulletList";
      const level = Math.min(6, Math.max(1, Number(block.level) || 1), lists.length + 1);
      lists.length = Math.min(lists.length, level);
      let list = lists[level - 1];
      if (!list || list.type !== type) {
        list = { type, content: [] };
        if (level === 1) content.push(list);
        else lists[level - 2].content!.at(-1)!.content!.push(list);
        lists[level - 1] = list;
      }
      list.content!.push({ type: "listItem", content: [node] });
    } else { lists.length = 0; content.push(node); }
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}
export function editorToPortable(doc: JSONContent): any[] {
  const blocks: any[] = [];
  const walk = (nodes: JSONContent[], listItem?: string, level = 1, quote = false) => {
    for (const node of nodes) {
      if (["bulletList", "orderedList"].includes(node.type ?? "")) { walk(node.content ?? [], node.type === "orderedList" ? "number" : "bullet", listItem ? level + 1 : level); continue; }
      if (node.type === "listItem") { walk(node.content ?? [], listItem, level); continue; }
      if (node.type === "blockquote") { walk(node.content ?? [], listItem, level, true); continue; }
      if (!["paragraph", "heading", "codeBlock"].includes(node.type ?? "")) continue;
      const defs: any[] = [];
      const children = (node.content ?? []).map(span => {
        const marks = (span.marks ?? []).flatMap(mark => {
          if (mark.type === "link") { const key = uid(); defs.push({ _type: "link", _key: key, href: mark.attrs?.href }); return [key]; }
          const name = Object.keys(markName).find(k => markName[k] === mark.type); return name ? [name] : [];
        });
        if (node.type === "codeBlock") marks.push("code");
        return { _type: "span", _key: uid(), text: span.type === "hardBreak" ? "\n" : span.text ?? "", marks };
      });
      blocks.push({ _type: "block", _key: uid(), style: quote ? "blockquote" : node.type === "heading" ? `h${node.attrs?.level ?? 2}` : "normal",
        markDefs: defs, children: children.length ? children : [{ _type: "span", _key: uid(), text: "", marks: [] }], ...(listItem ? { listItem, level } : {}) });
    }
  };
  walk(doc.content ?? []); return blocks;
}
