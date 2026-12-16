import { NextResponse, type NextRequest } from "next/server";
import { getAdminRole } from "@/lib/admin/guard";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { REPORT_TYPES, type ReportType } from "@/lib/feedback/analytics";
import { contentDisposition } from "@/lib/export/filename";
import { allow } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

/**
 * GET /api/admin/reports?type=weekly&from=YYYY-MM-DD&to=YYYY-MM-DD&lang=ar&format=pdf|xlsx
 * Admins only. Reads feedback through RLS, so a non-admin gets nothing even if this route were reached.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const format = sp.get("format");
  const type = sp.get("type") as ReportType | null;
  const lang = sp.get("lang");
  const from = sp.get("from") ?? undefined;
  const to = sp.get("to") ?? undefined;
  if ((format !== "pdf" && format !== "xlsx") || !type || !REPORT_TYPES.includes(type) || !isLocale(lang)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if ((from && !DATE.test(from)) || (to && !DATE.test(to)) || (from && to && from > to)) {
    return NextResponse.json({ error: "invalid_range" }, { status: 400 });
  }

  const ctx = await getAdminRole();
  if (!ctx) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!allow("report-export", ctx.user.id, 20, 3_600_000)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  try {
    const { buildReport } = await import("@/lib/feedback/report");
    const dict = await getDictionary(lang);
    const model = await buildReport(type, lang, dict, { from, to });

    let body: Uint8Array;
    if (format === "pdf") {
      const [{ reportHtml, logoDataUri }, { htmlToPdf }, { embeddedFontCss }] = await Promise.all([
        import("@/lib/feedback/export"),
        import("@/lib/export/pdf"),
        import("@/lib/export/fonts"),
      ]);
      body = await htmlToPdf(reportHtml(model, dict.feedback, await embeddedFontCss(), await logoDataUri()), dict.feedback.admin.reports.docTitle);
    } else {
      const { reportXlsx } = await import("@/lib/feedback/export");
      body = new Uint8Array(await reportXlsx(model, dict.feedback));
    }

    // Audit: who exported what, never the content.
    await (await createClient())
      .from("activity_logs")
      .insert({ user_id: ctx.user.id, action: "admin.report.exported", entity_type: "report", metadata: { type, format, from: model.from, to: model.to } })
      .then(() => undefined, () => undefined);

    const name = contentDisposition({
      utf8: `تقرير-رضا-العملاء-${type}-${model.from}.${format}`,
      ascii: `feedback-report-${type}-${model.from}.${format}`,
    });
    return new NextResponse(Buffer.from(body), {
      headers: { "Content-Type": TYPES[format], "Content-Disposition": name, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("feedback report failed", type, format, e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
