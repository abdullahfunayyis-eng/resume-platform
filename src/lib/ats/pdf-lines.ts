/** A positioned piece of text from a PDF page (pdf.js text item). */
export type PdfItem = { str: string; x: number; y: number; width: number; fontSize: number; hasEOL?: boolean };

/**
 * Rebuilds lines from item positions. Used when a PDF doesn't mark line ends
 * (common for files exported from Word, Canva or design tools): items on the same
 * baseline become one line, top to bottom; within a line items stay in visual
 * left-to-right order (Arabic word order is fixed later, like for any PDF).
 */
export function linesFromItems(items: PdfItem[]): string {
  const parts = items.filter((i) => i.str && i.str.trim() !== "");
  if (!parts.length) return "";
  const rows: { y: number; size: number; items: PdfItem[] }[] = [];
  for (const it of [...parts].sort((a, b) => b.y - a.y)) {
    const size = it.fontSize || 10;
    const row = rows.find((r) => Math.abs(r.y - it.y) <= Math.max(2, Math.min(r.size, size) * 0.45));
    if (row) row.items.push(it);
    else rows.push({ y: it.y, size, items: [it] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => {
      const its = r.items.sort((a, b) => a.x - b.x);
      let out = "";
      let end = -Infinity;
      for (const it of its) {
        const gap = it.x - end;
        if (out && gap > (it.fontSize || 10) * 0.15 && !out.endsWith(" ") && !it.str.startsWith(" ")) out += " ";
        out += it.str;
        end = it.x + (it.width || 0);
      }
      return out.replace(/\s+/g, " ").trim();
    })
    .filter(Boolean)
    .join("\n");
}

/** True when text extracted with end-of-line markers looks like one long run (no real lines). */
export function lacksLineBreaks(text: string): boolean {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (text.length < 400) return false;
  const longest = Math.max(...lines.map((l) => l.length));
  return lines.length < 6 || longest > 400 || text.length / lines.length > 160;
}
