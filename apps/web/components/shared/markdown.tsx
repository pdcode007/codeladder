import { Fragment } from "react";
import { cn } from "@/lib/utils";

/** Inline: **bold**, `code`, [text](url). Builds React nodes (no raw HTML), so it's safe for any text. */
function inline(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith("**")) out.push(<strong key={k} className="font-semibold text-foreground">{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={k} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-primary">{t.slice(1, -1)}</code>);
    else {
      const [, label, href] = t.match(/\[([^\]]+)\]\(([^)]+)\)/)!;
      const safe = /^(https?:\/\/|\/)/.test(href) ? href : "#";
      out.push(<a key={k} href={safe} target={safe.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="text-primary underline underline-offset-2">{label}</a>);
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Small Markdown renderer for lessons and AI answers: paragraphs, lists, code blocks, inline marks. */
export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(<pre key={b++} className="overflow-x-auto rounded-lg border border-border bg-code p-3 font-mono text-xs">{code.join("\n")}</pre>);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      const L = ordered ? "ol" : "ul";
      blocks.push(
        <L key={b++} className={cn("space-y-1 pl-5", ordered ? "list-decimal" : "list-disc")}>
          {items.map((it, k) => (
            <li key={k}>{inline(it, `${b}-${k}`)}</li>
          ))}
        </L>,
      );
      continue;
    }
    if (/^#{1,4}\s/.test(line)) {
      blocks.push(<p key={b++} className="font-heading text-sm text-foreground">{inline(line.replace(/^#+\s/, ""), `h${b}`)}</p>);
      i++;
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !lines[i].startsWith("```") && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) para.push(lines[i++]);
    blocks.push(
      <p key={b++}>
        {para.map((p, k) => (
          <Fragment key={k}>
            {k > 0 && " "}
            {inline(p, `${b}-${k}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className={cn("space-y-3 text-sm leading-relaxed text-muted-foreground", className)}>{blocks}</div>;
}
