import { memo, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { highlight } from "@/lib/highlight";
import { CopyButton } from "./CopyButton";

/**
 * Small safe Markdown renderer: builds React elements directly (never injects HTML).
 * Supports headings, bold/italic, inline code, fenced code with highlighting, links (http/https only),
 * ordered/unordered lists, blockquotes, tables, rules and auto-links.
 */

const INLINE_SRC = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\s][^*\n]*\*)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  // New RegExp per call: the function recurses, and a shared /g regex would corrupt lastIndex.
  const INLINE = new RegExp(INLINE_SRC.source, "g");
  for (let m = INLINE.exec(text); m; m = INLINE.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${n++}`;
    const s = m[0];
    if (m[1]) out.push(<code key={k}>{s.slice(1, -1)}</code>);
    else if (m[2] || m[3]) out.push(<strong key={k}>{inline(s.slice(2, -2), k)}</strong>);
    else if (m[4]) out.push(<em key={k}>{inline(s.slice(1, -1), k)}</em>);
    else if (m[5]) {
      const mm = s.match(/^\[([^\]]+)\]\((.+)\)$/)!;
      out.push(<a key={k} href={mm[2]} target="_blank" rel="noopener noreferrer nofollow">{mm[1]}</a>);
    } else out.push(<a key={k} href={s} target="_blank" rel="noopener noreferrer nofollow">{s}</a>);
    last = m.index + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const { t } = useI18n();
  return (
    <div className="code-block">
      <div className="code-head">
        <span>{lang || "text"}</span>
        <CopyButton text={code} label={t("chat.copyCode")} showLabel />
      </div>
      <pre tabIndex={0}><code>{highlight(code, lang)}</code></pre>
    </div>
  );
}

const isTableSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

function parse(src: string): ReactNode[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    const k = `b${key++}`;
    if (!line.trim()) { i++; continue; }
    const image = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+|data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+)\)$/);
    if (image) {
      blocks.push(
        <figure key={k} className="my-3 flex max-w-full flex-col items-start gap-2">
          <a href={image[2]} target="_blank" rel="noopener noreferrer" aria-label="Open image in new tab">
            <img src={image[2]} alt={image[1]} loading="lazy" className="max-h-[520px] max-w-full cursor-zoom-in rounded-lg object-contain" />
          </a>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-quiet btn-sm" href={image[2]} target="_blank" rel="noopener noreferrer">بازکردن تصویر</a>
            <a className="btn btn-quiet btn-sm" href={image[2]} download>دانلود تصویر</a>
          </div>
        </figure>,
      );
      i++;
      continue;
    }

    const fence = line.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) buf.push(lines[i++]);
      i++;
      blocks.push(<CodeBlock key={k} code={buf.join("\n")} lang={fence[2] || ""} />);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const Tag = `h${h[1].length}` as "h1" | "h2" | "h3" | "h4";
      blocks.push(<Tag key={k}>{inline(h[2], k)}</Tag>);
      i++; continue;
    }
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) { blocks.push(<hr key={k} />); i++; continue; }
    if (/^\s*>/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(<blockquote key={k}>{parse(buf.join("\n"))}</blockquote>);
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      blocks.push(
        <div key={k} className="table-wrap">
          <table>
            <thead><tr>{head.map((c, x) => <th key={x}>{inline(c, `${k}h${x}`)}</th>)}</tr></thead>
            <tbody>{rows.map((r, y) => <tr key={y}>{r.map((c, x) => <td key={x}>{inline(c, `${k}r${y}${x}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const ul = /^\s*[-*+]\s+/;
    const ol = /^\s*\d+[.)]\s+/;
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line);
      const re = ordered ? ol : ul;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ""));
      const Tag = ordered ? "ol" : "ul";
      blocks.push(<Tag key={k}>{items.map((it, x) => <li key={x}>{inline(it, `${k}i${x}`)}</li>)}</Tag>);
      continue;
    }
    const buf: string[] = [];
    while (
      i < lines.length && lines[i].trim() &&
      !/^\s*(```|~~~|#{1,4}\s|>|[-*+]\s|\d+[.)]\s)/.test(lines[i])
    ) buf.push(lines[i++]);
    if (!buf.length) { buf.push(lines[i++]); }
    blocks.push(
      <p key={k}>
        {buf.map((l, x) => (
          <span key={x}>{x > 0 && <br />}{inline(l, `${k}p${x}`)}</span>
        ))}
      </p>,
    );
  }
  return blocks;
}

export const Markdown = memo(function Markdown({ children }: { children: string }) {
  return <div className="md" dir="auto">{parse(children)}</div>;
});
