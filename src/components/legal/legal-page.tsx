import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { LegalDoc } from "@/content/legal";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export function LegalPage({ lang, dict, doc }: { lang: Locale; dict: Dictionary; doc: LegalDoc }) {
  const date = new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "long" }).format(
    new Date(doc.updated),
  );
  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-bold text-navy-900">{doc.title}</h1>
        <p className="mt-2 text-sm text-muted">
          {dict.legal.lastUpdated}: <time dateTime={doc.updated}>{date}</time>
        </p>
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{dict.legal.notLegalAdvice}</div>

        <nav aria-label={dict.legal.contents} className="mt-8 rounded-xl border border-line bg-surface p-5">
          <p className="mb-2 text-sm font-semibold text-navy-900">{dict.legal.contents}</p>
          <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-brand-700 hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 space-y-9">
          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="text-xl font-bold text-navy-900">
                {i + 1}. {s.title}
              </h2>
              {s.paragraphs?.map((p, j) => (
                <p key={j} className="mt-3 leading-relaxed text-navy-800">
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="mt-3 list-disc space-y-2 ps-5 leading-relaxed text-navy-800">
                  {s.bullets.map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
