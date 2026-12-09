import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getResumeDoc, toTemplateConfig } from "@/lib/resume/queries";
import { contentDisposition, exportFileName } from "@/lib/export/filename";
import { allowExport } from "@/lib/export/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

/** GET /api/resumes/:id/export?format=pdf|docx — owner only (RLS). */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/resumes/[id]/export">) {
  const { id } = await ctx.params;
  const format = request.nextUrl.searchParams.get("format");
  if (format !== "pdf" && format !== "docx") return NextResponse.json({ error: "format" }, { status: 400 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!allowExport(user.id)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });

  const found = await getResumeDoc(id); // RLS: only the owner's resume is returned
  if (!found) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { doc } = found;

  const supabase = await createClient();
  const { data: tpl } = doc.template_id
    ? await supabase.from("resume_templates").select("config").eq("id", doc.template_id).maybeSingle()
    : { data: null };
  const config = toTemplateConfig(tpl?.config);

  try {
    let body: Uint8Array;
    if (format === "pdf") {
      const [{ resumeHtml }, { htmlToPdf }] = await Promise.all([import("@/lib/export/html"), import("@/lib/export/pdf")]);
      body = await htmlToPdf(await resumeHtml(doc, config), doc.title);
    } else {
      const { resumeDocx } = await import("@/lib/export/docx");
      body = new Uint8Array(await resumeDocx(doc, config));
    }

    // Count exports for admin statistics (no content is logged).
    await supabase
      .from("activity_logs")
      .insert({ user_id: user.id, action: `resume.export.${format}`, entity_type: "resume", entity_id: id })
      .then(() => undefined, () => undefined);

    return new NextResponse(Buffer.from(body), {
      headers: {
        "Content-Type": TYPES[format],
        "Content-Disposition": contentDisposition(exportFileName(doc.title, doc.personal.full_name, format)),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    // Never log resume content: only the error type.
    console.error("export failed", format, e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
