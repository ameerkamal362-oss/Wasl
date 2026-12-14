import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";
import { balances, counterpart, listMyTx, loanSummaries, myTurn } from "@/lib/tx";
import { formatKD } from "@/lib/money";
import { firstName, fmtDay } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { TxRow } from "@/components/TxRow";
import { LiveRefresh } from "@/components/LiveRefresh";

export const metadata: Metadata = { title: "الرئيسية" };

const TURN_TEXT = {
  payer_hand_over: (n: string) => `تسليم مبلغ إلى ${n}: اضغط «سلّمت» عند التسليم`,
  receiver_confirm: (n: string) => `${n} يسلّمك مبلغاً: أكّد الاستلام`,
  dispute_receiver: (n: string) => `نزاع مع ${n}: يمكنك تأكيد الاستلام`,
  dispute_payer: (n: string) => `نزاع مع ${n}: هل استرجعت المبلغ؟`,
};

export default async function AppHome() {
  const [user, pin] = await Promise.all([requireUser(), getPinStatus()]);
  if (!pin.has_pin) redirect("/app/pin");

  const txs = await listMyTx();
  const { owedToMe, iOwe } = balances(txs, user.id);
  const net = owedToMe - iOwe;

  // Cash payments settle on the spot, so they are not debts. Show them as this month's totals.
  const monthKey = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuwait", year: "numeric", month: "2-digit" }).format(new Date(iso));
  const thisMonth = monthKey(new Date().toISOString());
  let cashPaid = 0;
  let cashReceived = 0;
  for (const t of txs) {
    if (t.kind !== "cash" || t.status !== "confirmed" || !t.confirmed_at) continue;
    if (monthKey(t.confirmed_at) !== thisMonth) continue;
    if (t.payer_id === user.id) cashPaid += t.amount_fils;
    else cashReceived += t.amount_fils;
  }
  const loans = loanSummaries(txs, user.id);
  const openLoans = loans.filter((l) => l.open > 0);
  const doneLoans = loans.filter((l) => l.open === 0);
  const todo = txs.filter((t) => myTurn(t, user.id));
  const recent = txs.filter((t) => !myTurn(t, user.id)).slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      <LiveRefresh />
      <h1 className="text-2xl font-bold">مرحباً {firstName(user.fullName)}</h1>

      <section aria-label="ملخص السلف" className="grid gap-3 md:grid-cols-3">
        <div className="rounded-3xl bg-brand p-5 text-brand-ink md:col-span-1">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
            <div>
              <p className="text-sm opacity-85">سلف لك عند الآخرين</p>
              <p className="text-2xl font-bold" dir="ltr">
                {formatKD(owedToMe)} <small className="text-sm">د.ك</small>
              </p>
            </div>
            <div>
              <p className="text-sm opacity-85">سلف عليك للآخرين</p>
              <p className="text-2xl font-bold" dir="ltr">
                {formatKD(iOwe)} <small className="text-sm">د.ك</small>
              </p>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-white/15 px-3 py-2 text-sm">
            الصافي: <b dir="ltr">{net > 0 ? "+" : ""}{formatKD(net)}</b> د.ك{" "}
            {net > 0 ? "لصالحك" : net < 0 ? "عليك" : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/20 pt-3 text-sm">
            <p>
              <span className="block text-xs opacity-80">دفعات نقدية هذا الشهر</span>
              <b dir="ltr">{formatKD(cashPaid)}</b> د.ك
            </p>
            <p>
              <span className="block text-xs opacity-80">مقبوضات نقدية هذا الشهر</span>
              <b dir="ltr">{formatKD(cashReceived)}</b> د.ك
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2">
          {todo.length === 0 ? (
            <div className="flex flex-1 flex-col justify-center gap-3 rounded-3xl border border-line p-5">
              <p className="font-semibold">لا توجد طلبات بانتظارك ✓</p>
              <p className="text-sm text-muted">
                لتسجيل دفعة نقدية أو سلفة، أنشئ معاملة جديدة ليؤكدها الطرف الآخر.
              </p>
              <Link
                href="/app/new"
                className="flex h-12 w-fit items-center rounded-2xl bg-brand px-5 font-semibold text-brand-ink hover:opacity-90"
              >
                + معاملة جديدة
              </Link>
            </div>
          ) : (
            todo.slice(0, 3).map((t) => {
              const other = counterpart(t, user.id);
              const turn = myTurn(t, user.id)!;
              const dispute = turn.startsWith("dispute");
              return (
                <Link
                  key={t.id}
                  href={`/app/tx/${t.id}`}
                  className={`flex items-center gap-3 rounded-3xl border-2 p-4 ${dispute ? "border-dispute-line bg-dispute-bg" : "border-brand bg-surface"}`}
                >
                  <Avatar id={other.id} name={other.full_name} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-semibold text-brand">
                      {dispute ? "⚠ متنازع عليها" : "بانتظار إجرائك"}
                    </span>
                    <span className="truncate font-semibold">
                      {TURN_TEXT[turn](firstName(other.full_name))}
                    </span>
                    <span className="truncate text-sm text-muted">{t.reason}</span>
                  </span>
                  <span className="text-lg font-bold" dir="ltr">
                    {formatKD(t.amount_fils)}
                  </span>
                </Link>
              );
            })
          )}
          {todo.length > 3 && (
            <Link href="/app/requests" className="text-sm font-semibold text-brand">
              كل الطلبات ({todo.length})
            </Link>
          )}
        </div>
      </section>

      {loans.length > 0 && (
        <section aria-labelledby="loans" className="flex flex-col gap-2">
          <h2 id="loans" className="text-lg font-bold">سلف مفتوحة</h2>
          {openLoans.length === 0 && (
            <p className="rounded-2xl bg-ok-bg p-4 text-center text-sm text-ok-ink">تم سداد جميع السلف ✓</p>
          )}
          <div className="grid gap-2 md:grid-cols-2">
            {openLoans.map((l) => {
              const pct = Math.round(((l.loan.amount_fils - l.open) / l.loan.amount_fils) * 100);
              return (
                <Link
                  key={l.loan.id}
                  href={`/app/tx/${l.loan.id}`}
                  className={`flex flex-col gap-2 rounded-2xl border p-4 ${l.overdue ? "border-minus bg-warn-bg/40" : "border-line"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      {firstName(l.other.full_name)}{" "}
                      <span className={`text-xs font-semibold ${l.iLent ? "text-brand" : "text-minus"}`}>
                        · {l.iLent ? "لك" : "عليك"}
                      </span>
                    </span>
                    {l.overdue ? (
                      <span className="rounded-full bg-warn-bg px-2.5 py-0.5 text-xs font-semibold text-minus">متأخرة</span>
                    ) : l.pending ? (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-brand">دفعة قيد التأكيد</span>
                    ) : (
                      <span className="text-xs text-muted">{l.loan.due_date ? `السداد ${fmtDay(l.loan.due_date)}` : l.loan.reason}</span>
                    )}
                  </span>
                  <span className="flex items-baseline justify-between">
                    <span className="text-sm text-muted">المتبقي من {formatKD(l.loan.amount_fils)}</span>
                    <span className="text-xl font-bold" dir="ltr">
                      {formatKD(l.open)} <small className="text-xs">د.ك</small>
                    </span>
                  </span>
                  <span className="h-2 rounded-full bg-surface" aria-hidden="true">
                    <span
                      className={`block h-2 rounded-full ${l.overdue ? "bg-minus" : "bg-brand"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                </Link>
              );
            })}
          </div>
          {doneLoans.length > 0 && (
            <details className="rounded-2xl border border-line p-3 text-sm">
              <summary className="cursor-pointer font-semibold">سلف مسددة ({doneLoans.length})</summary>
              <ul className="mt-2 flex flex-col">
                {doneLoans.map((l) => (
                  <li key={l.loan.id}>
                    <Link href={`/app/tx/${l.loan.id}`} className="flex justify-between border-b border-line py-2">
                      <span>
                        {firstName(l.other.full_name)} · {l.loan.reason}
                      </span>
                      <span className="text-ok-ink">
                        <b dir="ltr">{formatKD(l.loan.amount_fils)}</b> ✓
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section aria-labelledby="recent" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 id="recent" className="text-lg font-bold">آخر المعاملات</h2>
          {recent.length > 0 && (
            <Link href="/app/requests" className="text-sm font-semibold text-brand">
              عرض الكل
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="rounded-2xl bg-surface p-5 text-center text-sm text-muted">
            لا توجد معاملات بعد. سيظهر إيصالك الأول هنا.
          </p>
        ) : (
          <div className="flex flex-col">
            {recent.map((t) => (
              <TxRow key={t.id} tx={t} me={user.id} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
