import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export function AuthShell({
  lang,
  dict,
  title,
  subtitle,
  children,
  footer,
}: {
  lang: Locale;
  dict: Dictionary;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="flex flex-1 items-start justify-center bg-surface px-4 py-10 sm:py-16">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
