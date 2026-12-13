const TZ = "Asia/Kuwait";

const dateFmt = new Intl.DateTimeFormat("ar-KW-u-nu-latn", {
  timeZone: TZ, day: "numeric", month: "long", year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("ar-KW-u-nu-latn", {
  timeZone: TZ, hour: "numeric", minute: "2-digit",
});
const shortFmt = new Intl.DateTimeFormat("ar-KW-u-nu-latn", {
  timeZone: TZ, day: "numeric", month: "short",
});

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtShort = (iso: string) => shortFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => `${fmtDate(iso)} · ${fmtTime(iso)}`;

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
