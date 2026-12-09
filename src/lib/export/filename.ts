/** Safe download file name (keeps Arabic letters), plus an ASCII fallback. */
export function exportFileName(title: string, fullName: string, ext: "pdf" | "docx") {
  const base = (fullName.trim() || title.trim() || "resume")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} _.-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "resume";
  const ascii = base.replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, "-").replace(/^-+|-+$/g, "") || "resume";
  return { utf8: `${base}.${ext}`, ascii: `${ascii}.${ext}` };
}

export function contentDisposition(name: { utf8: string; ascii: string }) {
  return `attachment; filename="${name.ascii}"; filename*=UTF-8''${encodeURIComponent(name.utf8)}`;
}
