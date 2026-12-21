import type { ReactNode } from "react";
import { normalizeSiteHref, isInternalHref } from "@/lib/siteLink";
import b from "./Blog.module.css";

/**
 * A small Markdown reader for approved articles.
 *
 * WHY NOT A LIBRARY OR RAW HTML. The articles are written by the Content
 * Engine and approved by a person, but they are still text from outside this
 * codebase. Turning them into React elements (never dangerouslySetInnerHTML)
 * means nothing in an article can run script or add markup the site didn't
 * choose. It covers what the engine writes: headings, paragraphs, bullet and
 * numbered lists, quotes, rules, bold, italic, code and links. Anything else
 * shows as plain text.
 *
 * A "# Heading" becomes an h2: the page's h1 is the article title.
 */

type Block =
  | { t: "h"; level: 2 | 3 | 4; text: string }
  | { t: "p"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "quote"; text: string }
  | { t: "hr" };

export function parseBlocks(md: string): Block[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: "p", text: para.join(" ") });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) { flush(); continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      const level = Math.min(4, Math.max(2, h[1].length + 1)) as 2 | 3 | 4;
      out.push({ t: "h", level, text: h[2].replace(/\s+#+$/, "") });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flush(); out.push({ t: "hr" }); continue; }
    if (line.startsWith(">")) {
      flush();
      const q: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        q.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      i--;
      out.push({ t: "quote", text: q.join(" ") });
      continue;
    }
    const ul = /^[-*+]\s+/;
    const ol = /^\d+[.)]\s+/;
    if (ul.test(line) || ol.test(line)) {
      flush();
      const kind = ul.test(line) ? "ul" : "ol";
      const re = kind === "ul" ? ul : ol;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(re, ""));
        i++;
      }
      i--;
      out.push({ t: kind, items });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

/** Inline marks: **bold**, *italic*, `code`, [text](link). */
export function Inline({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_\s][^_]*)_|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const key = k++;
    if (m[2] ?? m[3]) parts.push(<strong key={key}>{m[2] ?? m[3]}</strong>);
    else if (m[4] ?? m[5]) parts.push(<em key={key}>{m[4] ?? m[5]}</em>);
    else if (m[6]) parts.push(<code key={key}>{m[6]}</code>);
    else if (m[7] && m[8]) parts.push(<SafeLink key={key} href={m[8]}>{m[7]}</SafeLink>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Only web links, mail links and paths on this site. Anything else is text. */
function SafeLink({ href, children }: { href: string; children: ReactNode }) {
  const h = normalizeSiteHref(href);
  if (isInternalHref(h)) return <a href={h}>{children}</a>;
  if (/^https?:\/\//i.test(h) || /^mailto:/i.test(h)) {
    return <a href={h} target="_blank" rel="noopener noreferrer nofollow">{children}</a>;
  }
  return <>{children}</>;
}

export default function Markdown({ md }: { md: string }) {
  return (
    <div className={b.body}>
      {parseBlocks(md).map((blk, i) => {
        switch (blk.t) {
          case "h": {
            const H = `h${blk.level}` as "h2" | "h3" | "h4";
            return <H key={i}><Inline text={blk.text} /></H>;
          }
          case "p":
            return <p key={i}><Inline text={blk.text} /></p>;
          case "quote":
            return <blockquote key={i}><Inline text={blk.text} /></blockquote>;
          case "hr":
            return <hr key={i} />;
          default: {
            const L = blk.t;
            return (
              <L key={i}>
                {blk.items.map((it, j) => (
                  <li key={j}><Inline text={it} /></li>
                ))}
              </L>
            );
          }
        }
      })}
    </div>
  );
}
