import type { TrustStats } from "@/lib/tx";

/** A person's track record in one line: confirmed receipts and objections. */
export function TrustLine({ stats, name }: { stats: TrustStats | null; name: string }) {
  if (!stats) return null;
  const { confirmed, objections } = stats;
  const receipts = confirmed === 0 ? "لا توجد إيصالات مؤكدة بعد" : `${confirmed} ${confirmed === 1 ? "إيصال مؤكد" : "إيصالات مؤكدة"}`;
  const warn = objections >= 2;
  return (
    <p
      className={`rounded-xl px-3 py-2 text-center text-sm ${
        warn ? "bg-warn-bg text-warn-ink" : "bg-brand/5 text-muted"
      }`}
    >
      سجل {name} في وصل: {receipts} ·{" "}
      {objections === 0
        ? "لا اعتراضات"
        : `${objections} ${objections === 1 ? "اعتراض" : "اعتراضات"} بعد التأكيد`}
      {warn && <span className="block text-xs">ننصح بعدّ المبلغ أمام الطرفين قبل المتابعة.</span>}
    </p>
  );
}
