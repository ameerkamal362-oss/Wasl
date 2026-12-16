"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, dirOf, type Lang } from "@/lib/i18n/core";
import { useLang } from "@/lib/i18n/client";

/** Switches the whole site between Arabic and English (saved for a year). */
export function LangToggle({ withLabel = false }: { withLabel?: boolean }) {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next: Lang = lang === "ar" ? "en" : "ar";
  const label = next === "en" ? "English" : "العربية";

  function toggle() {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    document.documentElement.dir = dirOf(next);
    start(() => router.refresh());
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-label={label}
      title={label}
      lang={next}
      className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold text-ink hover:bg-surface disabled:opacity-60"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M3 12h18 M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span>{withLabel ? label : next === "en" ? "EN" : "ع"}</span>
    </button>
  );
}
