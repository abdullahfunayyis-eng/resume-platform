import type { Locale } from "@/i18n/config";
import { adsConfig } from "@/lib/ads";
import { AdUnit } from "./ad-unit";

/** One responsive display ad on a public page; renders nothing while ads are off. */
export function AdSlot({ placement, lang }: { placement: string; lang: Locale }) {
  const cfg = adsConfig();
  if (!cfg) return null;
  return (
    <aside aria-label={lang === "ar" ? "إعلان" : "Advertisement"} className="my-10" data-placement={placement}>
      <p className="mb-1 text-center text-[11px] uppercase tracking-wide text-muted">{lang === "ar" ? "إعلان" : "Advertisement"}</p>
      <AdUnit client={cfg.client} slot={cfg.slot} />
    </aside>
  );
}
