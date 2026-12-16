import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import ar from "@/i18n/dictionaries/ar.json";
import en from "@/i18n/dictionaries/en.json";
import { reportHtml, reportXlsx } from "./export";
import { summarize, type FeedbackRow } from "./analytics";
import type { ReportModel } from "./report";

const row = (p: Partial<FeedbackRow>): FeedbackRow => ({
  id: Math.random().toString(36).slice(2), reference: "FB-261216-AAAAA", created_at: "2026-12-15T10:00:00Z",
  visit_date: "2026-12-15", customer_type: "individual", service_type: "خدمة",
  rate_speed: 4, rate_quality: 3, rate_staff: 4, rate_reception: 4, rate_punctuality: 5, rate_procedures: 2,
  rate_cleanliness: null, price_perception: "high", price_clear: "partly", price_fits_quality: "no",
  suggested_price: null, overall_satisfaction: 2, recommend: "no", kind: "complaint", topic: "price",
  title: "السعر مرتفع", details: "تفاصيل كافية للشكوى", status: "new", ...p,
});

function model(rows: FeedbackRow[], lang: "ar" | "en" = "ar"): ReportModel {
  const summary = summarize(rows);
  return {
    type: "weekly", lang, from: "2026-12-10", to: "2026-12-16", generatedAt: "2026-12-16T09:00:00Z",
    summary, records: rows, execText: "ملخص", recommendationTexts: ["توصية واحدة"], strengthNames: ["جودة الخدمة"], weaknessNames: ["سهولة الإجراءات"],
  };
}

describe("report exports", () => {
  it("renders all eight required sections in Arabic RTL", () => {
    const html = reportHtml(model([row({})]), ar.feedback, "");
    expect(html).toContain('dir="rtl"');
    for (const h of [
      ar.feedback.admin.reports.execSummary, ar.feedback.admin.reports.totals, ar.feedback.admin.reports.averages,
      ar.feedback.admin.reports.topComplaints, ar.feedback.admin.reports.topSuggestions, ar.feedback.admin.reports.strengths,
      ar.feedback.admin.reports.weaknesses, ar.feedback.admin.reports.recommendations,
    ]) {
      expect(html).toContain(h);
    }
  });

  it("escapes customer text so a title cannot inject markup", () => {
    const html = reportHtml(model([row({ title: '<script>alert("x")</script>', details: "ok details here" })]), ar.feedback, "");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
  });

  it("renders English LTR when asked", () => {
    const html = reportHtml(model([row({})], "en"), en.feedback, "");
    expect(html).toContain('dir="ltr"');
    expect(html).toContain(en.feedback.admin.reports.docTitle);
  });

  it("writes a readable Excel workbook with one row per evaluation", async () => {
    const buf = await reportXlsx(model([row({}), row({ reference: "FB-261216-BBBBB", kind: "praise", topic: null, title: "=HYPERLINK(\"x\")" })]), ar.feedback);
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const records = wb.getWorksheet(ar.feedback.admin.reports.sheetRecords);
    expect(records?.rowCount).toBe(3); // header + 2 evaluations
    // Customer text starting with "=" is stored as plain text, never as a formula.
    const titles = [records!.getCell("E3").value, records!.getCell("E2").value];
    expect(titles).toContain('=HYPERLINK("x")');
    expect(records!.getCell("E3").type).not.toBe(ExcelJS.ValueType.Formula);
  });
});
