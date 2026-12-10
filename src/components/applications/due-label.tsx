import type { Dictionary } from "@/i18n/get-dictionary";
import { daysUntil } from "@/lib/applications/schema";

/** "Overdue 2 days" / "Today" / "in 3 days" with colour by urgency. */
export function DueLabel({ date, t }: { date: string; t: Dictionary["applications"] }) {
  const n = daysUntil(date);
  const text = n < 0 ? t.due.overdue.replace("{n}", String(-n)) : n === 0 ? t.due.today : t.due.soon.replace("{n}", String(n));
  const tone = n < 0 ? "bg-red-100 text-red-800" : n <= 1 ? "bg-amber-100 text-amber-900" : "bg-surface text-navy-800";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>⏰ {t.followUp}: {text}</span>;
}
