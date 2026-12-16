import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { FeedbackRow, Summary } from "./analytics";
import type { ReportModel } from "./report";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (n: number | null, digits = 1) => (n === null ? "—" : n.toFixed(digits));

type D = Dictionary["feedback"];

/** The brand logo as a data URI, so the PDF renderer needs no network access. */
let logoCache: string | null = null;
export async function logoDataUri(): Promise<string> {
  if (!logoCache) {
    const b64 = (await readFile(path.join(process.cwd(), "public/feedback/logo.png"))).toString("base64");
    logoCache = `data:image/png;base64,${b64}`;
  }
  return logoCache;
}

/** Standalone HTML for the PDF renderer. Every customer-written string is escaped. */
export function reportHtml(m: ReportModel, dict: D, fontCss: string, logoSrc?: string): string {
  const r = dict.admin.reports;
  const L = r.labels;
  const s: Summary = m.summary;
  const dir = m.lang === "ar" ? "rtl" : "ltr";
  const f = dict.f;
  const topic = (t: FeedbackRow["topic"]) => (t ? f.topics[t] : "—");
  const kind = (k: FeedbackRow["kind"]) => f.kinds[k];
  const pillList = (items: { title: string; count: number; topic: FeedbackRow["topic"] }[]) =>
    items.length === 0
      ? `<p class="muted">${esc(r.none)}</p>`
      : `<ol>${items.map((i) => `<li>${esc(i.title)} <span class="muted">(${esc(r.count.replace("{n}", String(i.count)))} · ${esc(topic(i.topic))})</span></li>`).join("")}</ol>`;
  const bullets = (xs: string[]) => (xs.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="muted">${esc(r.none)}</p>`);
  const itemRows = s.items
    .map((i) => `<tr><td>${esc(r.itemNames[i.key])}</td><td class="num">${esc(num(i.avg))} / 5</td><td class="num">${i.n}</td></tr>`)
    .join("");
  const priceRows = (Object.keys(s.priceDist) as (keyof typeof s.priceDist)[])
    .map((k) => `<tr><td>${esc(f.priceLevels[k])}</td><td class="num">${s.priceDist[k]}</td></tr>`)
    .join("");
  const recRows = m.records
    .map(
      (x) => `<tr>
        <td class="ref" dir="ltr">${esc(x.reference)}</td>
        <td>${esc(x.created_at.slice(0, 10))}</td>
        <td>${esc(kind(x.kind))}</td>
        <td>${esc(topic(x.topic))}</td>
        <td dir="auto">${esc(x.title)}</td>
        <td class="num">${x.overall_satisfaction}</td>
        <td>${esc(dict.admin.status[x.status])}</td>
      </tr>`,
    )
    .join("");
  const hd = r.columns;

  return `<!DOCTYPE html>
<html lang="${m.lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<title>${esc(r.docTitle)}</title>
<style>
${fontCss}
@page { size: A4; margin: 14mm 13mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Readex Pro", sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.6; }
header { background: #1e3a5f; color: #fff; padding: 14px 18px; border-radius: 8px; }
header h1 { margin: 0; font-size: 18pt; }
header p { margin: 4px 0 0; font-size: 9.5pt; opacity: .9; }
h2 { font-size: 12.5pt; color: #1e3a5f; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin: 16px 0 8px; break-after: avoid; }
p, li { margin: 0 0 4px; }
ul, ol { margin: 0; padding-inline-start: 20px; }
.muted { color: #64748b; font-size: 9.5pt; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; }
.kpi b { display: block; font-size: 14pt; color: #0f172a; }
.kpi span { font-size: 9pt; color: #475569; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin-top: 6px; }
th, td { border-bottom: 1px solid #e2e8f0; padding: 4px 6px; text-align: start; vertical-align: top; }
th { background: #f1f5f9; font-weight: 600; }
td.num, th.num { text-align: center; }
td.ref { font-family: monospace; font-size: 8.5pt; }
tr { break-inside: avoid; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.note { font-size: 8.5pt; color: #64748b; margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 6px; }
</style>
</head>
<body>
<header>
  ${logoSrc ? `<img src="${logoSrc}" alt="${esc(dict.logoAlt)}" style="height:34px;margin-bottom:6px;background:#fff;border-radius:4px;padding:2px">` : ""}
  <h1>${esc(r.docTitle)}</h1>
  <p>${esc(r.types[m.type])} · ${esc(r.period.replace("{from}", m.from).replace("{to}", m.to))}</p>
  <p>${esc(r.generated.replace("{date}", m.generatedAt.slice(0, 10)))} · ${esc(r.recordCount.replace("{n}", String(m.records.length)))}</p>
</header>

<h2>${esc(r.execSummary)}</h2>
<p>${esc(m.execText)}</p>

<h2>${esc(r.totals)}</h2>
<div class="kpis">
  <div class="kpi"><b>${s.total}</b><span>${esc(L.total)}</span></div>
  <div class="kpi"><b>${s.kinds.complaint}</b><span>${esc(L.complaints)}</span></div>
  <div class="kpi"><b>${s.kinds.suggestion}</b><span>${esc(L.suggestions)}</span></div>
  <div class="kpi"><b>${s.openComplaints}</b><span>${esc(L.open)}</span></div>
  <div class="kpi"><b>${s.kinds.praise}</b><span>${esc(L.praise)}</span></div>
  <div class="kpi"><b>${s.kinds.note}</b><span>${esc(L.notes)}</span></div>
  <div class="kpi"><b>${s.pricePositivePct}%</b><span>${esc(L.pricePositive)}</span></div>
  <div class="kpi"><b>${s.recommendYesPct}%</b><span>${esc(L.recommendYes)}</span></div>
</div>

<h2>${esc(r.averages)}</h2>
<div class="grid2">
  <div><p><b>${esc(L.satisfaction)}:</b> ${esc(num(s.avgSatisfaction))} / 5</p>
       <p><b>${esc(L.service)}:</b> ${esc(num(s.avgService))} / 5</p>
       <p><b>${esc(L.priceClear)}:</b> ${s.priceClearYesPct}% · <b>${esc(L.priceFit)}:</b> ${s.priceFitYesPct}%</p></div>
  <div><table><thead><tr><th>${esc(hd.service)}</th><th class="num">${esc(r.columns.service_avg)}</th><th class="num">n</th></tr></thead><tbody>${itemRows}</tbody></table></div>
</div>
<table style="margin-top:8px"><thead><tr><th>${esc(f.pricePerception)}</th><th class="num">n</th></tr></thead><tbody>${priceRows}</tbody></table>

<h2>${esc(r.topComplaints)}</h2>
${pillList(s.topComplaints)}

<h2>${esc(r.topSuggestions)}</h2>
${pillList(s.topSuggestions)}

<h2>${esc(r.strengths)}</h2>
${bullets(m.strengthNames)}

<h2>${esc(r.weaknesses)}</h2>
${bullets(m.weaknessNames)}

<h2>${esc(r.recommendations)}</h2>
${bullets(m.recommendationTexts)}

<h2>${esc(L.records)} (${m.records.length})</h2>
${m.records.length === 0 ? `<p class="muted">${esc(r.noRecords)}</p>` : `<table>
<thead><tr><th>${esc(hd.reference)}</th><th>${esc(hd.date)}</th><th>${esc(hd.kind)}</th><th>${esc(hd.topic)}</th><th>${esc(hd.title)}</th><th class="num">${esc(hd.satisfaction)}</th><th>${esc(hd.status)}</th></tr></thead>
<tbody>${recRows}</tbody></table>`}

<p class="note">${esc(r.privacy)}</p>
</body>
</html>`;
}

/** Excel workbook: a summary sheet and one row per evaluation in the report. */
export async function reportXlsx(m: ReportModel, dict: D): Promise<Buffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "ATS Resume Platform";
  wb.created = new Date(m.generatedAt);
  const r = dict.admin.reports;
  const s = m.summary;
  const rtl = m.lang === "ar";

  const sum = wb.addWorksheet(r.sheetSummary, { views: [{ rightToLeft: rtl }] });
  sum.columns = [{ width: 42 }, { width: 22 }];
  sum.addRow([r.docTitle]).font = { bold: true, size: 14 };
  sum.addRow([r.types[m.type]]);
  sum.addRow([r.period.replace("{from}", m.from).replace("{to}", m.to)]);
  sum.addRow([r.recordCount.replace("{n}", String(m.records.length))]);
  sum.addRow([]);
  const kv: [string, string | number][] = [
    [r.labels.total, s.total],
    [r.labels.complaints, s.kinds.complaint],
    [r.labels.suggestions, s.kinds.suggestion],
    [r.labels.open, s.openComplaints],
    [r.labels.praise, s.kinds.praise],
    [r.labels.satisfaction, s.avgSatisfaction ?? "—"],
    [r.labels.service, s.avgService ?? "—"],
    [r.labels.pricePositive, `${s.pricePositivePct}%`],
    [r.labels.priceClear, `${s.priceClearYesPct}%`],
    [r.labels.priceFit, `${s.priceFitYesPct}%`],
    [r.labels.recommendYes, `${s.recommendYesPct}%`],
  ];
  for (const [k, v] of kv) sum.addRow([k, v]);
  sum.addRow([]);
  sum.addRow([r.execSummary]).font = { bold: true };
  sum.addRow([m.execText]);
  for (const [title, items] of [
    [r.strengths, m.strengthNames],
    [r.weaknesses, m.weaknessNames],
    [r.recommendations, m.recommendationTexts],
  ] as const) {
    sum.addRow([]);
    sum.addRow([title]).font = { bold: true };
    if (items.length === 0) sum.addRow([r.none]);
    for (const it of items) sum.addRow([it]);
  }

  const rec = wb.addWorksheet(r.sheetRecords, { views: [{ rightToLeft: rtl, state: "frozen", ySplit: 1 }] });
  const c = r.columns;
  rec.columns = [
    { header: c.reference, key: "reference", width: 18 },
    { header: c.date, key: "date", width: 14 },
    { header: c.kind, key: "kind", width: 14 },
    { header: c.topic, key: "topic", width: 18 },
    { header: c.title, key: "title", width: 40 },
    { header: c.details, key: "details", width: 60 },
    { header: c.satisfaction, key: "sat", width: 12 },
    { header: c.service_avg, key: "svc", width: 14 },
    { header: c.price, key: "price", width: 18 },
    { header: c.customerType, key: "ctype", width: 14 },
    { header: c.service, key: "service", width: 22 },
    { header: c.status, key: "status", width: 16 },
  ];
  rec.getRow(1).font = { bold: true };
  const kindName = (k: FeedbackRow["kind"]) => dict.f.kinds[k];
  for (const x of m.records) {
    const svc = [x.rate_speed, x.rate_quality, x.rate_staff, x.rate_reception, x.rate_punctuality, x.rate_procedures, x.rate_cleanliness]
      .filter((v): v is number => typeof v === "number");
    rec.addRow({
      reference: x.reference,
      date: x.created_at.slice(0, 10),
      kind: kindName(x.kind),
      topic: x.topic ? dict.f.topics[x.topic] : "",
      title: x.title,
      details: x.details,
      sat: x.overall_satisfaction,
      svc: svc.length ? Number((svc.reduce((a, b) => a + b, 0) / svc.length).toFixed(1)) : "",
      price: dict.f.priceLevels[x.price_perception],
      ctype: dict.f[x.customer_type],
      service: x.service_type,
      status: dict.admin.status[x.status],
    });
  }
  if (m.records.length === 0) rec.addRow({ title: r.noRecords });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
