import type { Note } from "./types";

/** Fills {param} placeholders in a localised template. Arrays become lists. */
export function fill(template: string, params: Record<string, unknown> = {}, listSep = ", "): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    if (Array.isArray(v)) return v.join(listSep);
    return v === undefined || v === null ? "" : String(v);
  });
}

export function formatNote(note: Note, templates: Record<string, string>, listSep: string): string | null {
  const tpl = templates[note.code];
  return tpl ? fill(tpl, note.params ?? {}, listSep) : null;
}
