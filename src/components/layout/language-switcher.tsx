"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { switchLocalePath, type Locale } from "@/i18n/config";

export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const target: Locale = current === "ar" ? "en" : "ar";
  const href = switchLocalePath(pathname || "/", target) + (search ? `?${search}` : "");

  return (
    <Link
      href={href}
      hrefLang={target}
      lang={target}
      className="whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-surface"
    >
      {label}
    </Link>
  );
}
