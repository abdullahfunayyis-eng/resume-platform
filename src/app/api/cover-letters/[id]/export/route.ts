import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/assistant/letters-queries";
import { contentDisposition, exportFileName } from "@/lib/export/filename";
import { allowExport } from "@/lib/export/rate-limit";

export const runtime = "nodejs";

/** GET /api/cover-letters/:id/export — Word file of the owner's letter (RLS). */
export async function GET(_request: Request, ctx: RouteContext<"/api/cover-letters/[id]/export">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!allowExport(user.id)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
  const letter = await getLetter(id);
  if (!letter) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const { letterDocx } = await import("@/lib/export/docx");
    const body = await letterDocx(letter.content, letter.locale);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": contentDisposition(exportFileName(letter.title, "", "docx")),
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
