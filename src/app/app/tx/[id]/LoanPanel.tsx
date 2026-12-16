import Link from "next/link";
import type { LoanSummary, Tx } from "@/lib/tx";
import { formatKD } from "@/lib/money";
import { fmtDate, fmtDay, receiptNo } from "@/lib/format";
import { RepayForm } from "./RepayForm";
import { getLang, getT } from "@/lib/i18n/server";

const STATUS: Record<Tx["status"], { text: string; cls: string }> = {
  confirmed: { text: "مؤكدة ✓", cls: "text-ok-ink" },
  pending: { text: "بانتظار التأكيد", cls: "text-warn-ink" },
  disputed: { text: "متنازع عليها", cls: "text-warn-ink" },
  rejected: { text: "مرفوضة", cls: "text-muted" },
  cancelled: { text: "ملغاة", cls: "text-muted" },
};

/** A confirmed loan: what's left, a progress bar, the repayments, and the repay button. */
export async function LoanPanel({ s, repayments, otherFirst }: { s: LoanSummary; repayments: Tx[]; otherFirst: string }) {
  const { loan, open, repaid, pending, overdue, iLent } = s;
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const pct = Math.round((repaid / loan.amount_fils) * 100);
  const done = open === 0;
  return (
    <section aria-label={t("سداد السلفة")} className="flex flex-col gap-4">
      <div className={`flex flex-col gap-3 rounded-3xl p-5 ${done ? "bg-[#15803D] text-white" : "bg-brand text-brand-ink"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm opacity-90">
            {t(done ? "سدّد {name} المبلغ كاملاً" : iLent ? "المتبقي لدى {name}" : "المتبقي عليك لـ{name}", { name: otherFirst })}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs ${overdue ? "bg-[#FEF3F2] font-semibold text-[#B42318]" : "bg-current/15"}`}>
            {done
              ? t("✓ مسددة بالكامل")
              : overdue
                ? t("متأخرة")
                : loan.due_date
                  ? t("السداد {date}", { date: fmtDay(loan.due_date, lang) })
                  : t("دون موعد محدد")}
          </span>
        </div>
        <span className="text-4xl leading-none font-bold" dir="ltr">
          {formatKD(open)} <small className="text-base">{t("د.ك")}</small>
        </span>
        <div
          className="h-2.5 rounded-full bg-current/25"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("نسبة السداد")}
        >
          <div className="h-2.5 rounded-full bg-current" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-sm opacity-95">
          <span>
            {t("تم سداد {paid} من {total}", { paid: formatKD(repaid), total: formatKD(loan.amount_fils) })}
          </span>
          <span>{pct}%</span>
        </div>
      </div>

      {done ? (
        <p className="rounded-2xl bg-ok-bg p-3 text-center text-sm text-ok-ink">
          {t("نُقلت إلى السلف المسددة. لكل دفعة إيصال مؤكد من الطرفين.")}
        </p>
      ) : pending ? (
        <Link
          href={`/app/tx/${pending.id}`}
          className="flex items-center justify-between rounded-2xl border-2 border-brand bg-surface p-4 font-semibold"
        >
          <span>{t("دفعة بقيمة {amount} بانتظار التأكيد", { amount: formatKD(pending.amount_fils) })}</span>
          <span className="text-brand">{t("فتح ←")}</span>
        </Link>
      ) : iLent ? (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-6 text-muted">
          {t("بانتظار أن يسدّد {name}. ستصلك رسالة عندما يرسل دفعة لتأكيدها.", { name: otherFirst })}
        </p>
      ) : (
        <RepayForm loanId={loan.id} open={open} otherName={otherFirst} iLent={false} />
      )}

      <div className="flex flex-col gap-1">
        <h2 className="text-base font-bold">{t("الدفعات")}</h2>
        {repayments.length === 0 && <p className="text-sm text-muted">{t("لا توجد دفعات بعد.")}</p>}
        <ol className="flex flex-col">
          {[...repayments].reverse().map((r) => (
            <li key={r.id}>
              <Link href={`/app/tx/${r.id}`} className="flex items-center justify-between gap-3 border-b border-line py-3">
                <span className="flex flex-col">
                  <span className="font-semibold">{t("دفعة سداد")}</span>
                  <span className="text-xs text-muted">
                    {fmtDate(r.created_at, lang)}
                    {r.status === "confirmed" ? <> · <span dir="ltr">{receiptNo(r.receipt_seq, r.created_at)}</span></> : null}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <b dir="ltr">{formatKD(r.amount_fils)}</b>
                  <span className={`text-xs ${STATUS[r.status].cls}`}>{t(STATUS[r.status].text)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
