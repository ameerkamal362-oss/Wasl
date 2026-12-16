const TZ = "Asia/Kuwait";

type L = "ar" | "en";
const LOCALE: Record<L, string> = { ar: "ar-KW-u-nu-latn", en: "en-GB" };
const make = (opts: Intl.DateTimeFormatOptions) => ({
  ar: new Intl.DateTimeFormat(LOCALE.ar, { timeZone: TZ, ...opts }),
  en: new Intl.DateTimeFormat(LOCALE.en, { timeZone: TZ, ...opts }),
});
const dateFmt = make({ day: "numeric", month: "long", year: "numeric" });
const timeFmt = make({ hour: "numeric", minute: "2-digit" });
const shortFmt = make({ day: "numeric", month: "short" });

export const fmtDate = (iso: string, lang: L = "ar") => dateFmt[lang].format(new Date(iso));
export const fmtTime = (iso: string, lang: L = "ar") => timeFmt[lang].format(new Date(iso));
export const fmtShort = (iso: string, lang: L = "ar") => shortFmt[lang].format(new Date(iso));
export const fmtDateTime = (iso: string, lang: L = "ar") => `${fmtDate(iso, lang)} · ${fmtTime(iso, lang)}`;

/** WSL-2026-000123 */
export function receiptNo(seq: number, createdAt: string) {
  const year = new Intl.DateTimeFormat("en", { timeZone: TZ, year: "numeric" }).format(
    new Date(createdAt),
  );
  return `WSL-${year}-${String(seq).padStart(6, "0")}`;
}

export const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;

/** Hours elapsed since an ISO time (server-side, per request). */
export function hoursSince(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 36e5;
}

/** "2026-12-20" (a due date) -> "20 ديسمبر 2026". */
export const fmtDay = (ymd: string, lang: L = "ar") => fmtDate(`${ymd}T12:00:00Z`, lang);
