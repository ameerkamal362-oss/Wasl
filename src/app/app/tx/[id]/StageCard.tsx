import type { Tx } from "@/lib/tx";
import { getT } from "@/lib/i18n/server";

/** Where the transaction is, and whose move it is. */
export async function StageCard({ tx, iPay, other }: { tx: Tx; iPay: boolean; other: string }) {
  const t = await getT();
  const handed = !!tx.payer_confirmed_at;
  const doneCount = handed ? 2 : 1;
  const names = ["أُنشئت", "سلّمت", "استلمت", "مؤكد"];
  const myTurnNow = iPay ? !handed : handed;
  const title = t(
    iPay
      ? handed
        ? "بانتظار {name} لتأكيد الاستلام"
        : "دورك: سلّم المبلغ ثم اضغط «سلّمت»"
      : handed
        ? "دورك: عُدّ المبلغ ثم اضغط «استلمت»"
        : "بانتظار {name} لتسليم المبلغ",
    { name: other },
  );
  const sub = t(
    myTurnNow
    ? "الخطوة التالية تحتاج رقمك السري."
    : iPay
      ? "ستصلك رسالة فور تأكيده. لا تغادر قبل ظهورها."
      : "تتحدّث الصفحة تلقائياً، لا حاجة للتحديث.",
  );
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-line p-4" aria-label={t("مراحل المعاملة")}>
      <ol className="flex items-start">
        {names.map((n, i) => {
          const done = i < doneCount;
          const current = i === doneCount;
          return (
            <li key={n} className={`flex items-start ${i < names.length - 1 ? "flex-1" : ""}`} aria-current={current ? "step" : undefined}>
              <span className="flex w-14 flex-col items-center gap-1.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold ${
                    done
                      ? "border-brand bg-brand text-brand-ink"
                      : current
                        ? "border-brand bg-card text-brand ring-4 ring-brand/15"
                        : "border-line text-muted"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className={`text-xs ${current ? "font-bold text-brand" : done ? "text-brand" : "text-muted"}`}>{t(n)}</span>
              </span>
              {i < names.length - 1 && (
                <span className={`mt-4 h-[3px] flex-1 rounded-full ${i < doneCount - 1 ? "bg-brand" : "bg-line"}`} />
              )}
            </li>
          );
        })}
      </ol>
      <div
        role="status"
        className={`flex items-center gap-3 rounded-2xl p-3 ${myTurnNow ? "bg-accent/10" : "bg-surface"}`}
      >
        <span className={`h-2.5 w-2.5 shrink-0 animate-pulse rounded-full ${myTurnNow ? "bg-accent" : "bg-brand"}`} />
        <span className="flex flex-col">
          <b className="text-[15px]">{title}</b>
          <span className="text-xs text-muted">{sub}</span>
        </span>
      </div>
    </section>
  );
}
