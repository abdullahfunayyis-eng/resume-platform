import type { Locale } from "@/i18n/config";

export function formatDateTime(iso: string, lang: Locale): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(new Date(iso));
}

/** Date only (e.g. "13 ديسمبر 2026"), Gregorian, Latin digits. */
export function formatDate(isoDate: string, lang: Locale): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { dateStyle: "long", timeZone: "Asia/Riyadh" }).format(
    new Date(`${isoDate.slice(0, 10)}T12:00:00+03:00`),
  );
}
