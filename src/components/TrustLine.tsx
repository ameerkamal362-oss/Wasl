import type { TrustStats } from "@/lib/tx";

/** "12 وصل مؤكد · ما اعترض على ولا وصل" — a person's track record in one line. */
export function TrustLine({ stats, name }: { stats: TrustStats | null; name: string }) {
  if (!stats) return null;
  const { confirmed, objections } = stats;
  const receipts = confirmed === 0 ? "ولا وصل مؤكد لسا" : `${confirmed} ${confirmed === 1 ? "وصل مؤكد" : "وصولات مؤكدة"}`;
  const warn = objections >= 2;
  return (
    <p
      className={`rounded-xl px-3 py-2 text-center text-sm ${
        warn ? "bg-warn-bg text-warn-ink" : "bg-brand/5 text-muted"
      }`}
    >
      سجل {name} بوصل: {receipts} ·{" "}
      {objections === 0
        ? "ما اعترض على أي وصل"
        : `اعترض ${objections} ${objections === 1 ? "مرة" : "مرات"} بعد ما أكّد`}
      {warn && <span className="block text-xs">عدّ الفلوس قدام بعض قبل ما تكمل.</span>}
    </p>
  );
}
