import type { ReactNode } from "react";

/**
 * Tiny, safe renderer for the Markdown that chat models usually produce:
 * paragraphs, "-" / "1." lists, tables, **bold**, `code`. It builds React
 * elements (never raw HTML), so model output can't inject markup.
 */

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const token = m[0];
    out.push(
      token.startsWith("**") ? (
        <strong key={i++} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      ) : (
        <code key={i++} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em]">
          {token.slice(1, -1)}
        </code>
      )
    );
    last = m.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;

function cells(row: string) {
  return row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; rows: string[][] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    if (TABLE_ROW.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && TABLE_ROW.test(lines[i])) {
        // Skip the "|---|---|" separator row.
        if (lines[i].replace(/[\s|:-]/g, "") !== "") rows.push(cells(lines[i]));
        i++;
      }
      blocks.push({ kind: "table", rows });
      continue;
    }

    if (BULLET.test(line) || NUMBERED.test(line)) {
      const ordered = NUMBERED.test(line) && !BULLET.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const m = (ordered ? NUMBERED : BULLET).exec(lines[i]);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ kind: ordered ? "ol" : "ul", items });
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !TABLE_ROW.test(lines[i]) &&
      !BULLET.test(lines[i]) &&
      !NUMBERED.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    blocks.push({ kind: "p", lines: para });
  }
  return blocks;
}

export default function RichText({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <div className="space-y-2.5">
      {blocks.map((b, i) => {
        if (b.kind === "p") {
          return (
            <p key={i}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(l.replace(/^#{1,6}\s+(.*)$/, "**$1**"))}
                </span>
              ))}
            </p>
          );
        }
        if (b.kind === "table") {
          const [head, ...body] = b.rows;
          return (
            <div key={i} className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-max border-collapse text-left text-[13px]">
                <thead>
                  <tr>
                    {head.map((c, j) => (
                      <th key={j} className="border-b border-line px-2 py-1.5 font-semibold text-muted">
                        {inline(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.map((r, j) => (
                    <tr key={j}>
                      {r.map((c, k) => (
                        <td key={k} className="border-b border-line/60 px-2 py-1.5 tabular-nums">
                          {inline(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        const List = b.kind === "ol" ? "ol" : "ul";
        return (
          <List
            key={i}
            className={`space-y-1 pl-5 ${b.kind === "ol" ? "list-decimal" : "list-disc"} marker:text-subtle`}
          >
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}