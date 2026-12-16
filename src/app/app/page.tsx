import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";
import { balances, counterpart, listMyTx, loanSummaries, myTurn } from "@/lib/tx";
import { formatKD } from "@/lib/money";
import { firstName, fmtDay, fmtTime } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { TxRow } from "@/components/TxRow";
import { LiveRefresh } from "@/components/LiveRefresh";
import { HowItWorks, QuickActions } from "@/components/QuickActions";
import { GuideBubbles, type GuideStep } from "@/components/GuideBubbles";

export const metadata: Metadata = { title: "الرئيسية" };

const TURN_TEXT = {
  payer_hand_over: (n: string) => `تسليم مبلغ إلى ${n}: اضغط «سلّمت» عند التسليم`,
  receiver_confirm: (n: string) => `${n} يسلّمك مبلغاً: أكّد الاستلام`,
  dispute_receiver: (n: string) => `نزاع مع ${n}: يمكنك تأكيد الاستلام`,
  dispute_payer: (n: string) => `نزاع مع ${n}: هل استرجعت المبلغ؟`,
};

const TURN_BUTTON = {
  payer_hand_over: "افتح المعاملة",
  receiver_confirm: "أكّد الاستلام",
  dispute_receiver: "افتح النزاع",
  dispute_payer: "افتح النزاع",
};

const GUIDE: GuideStep[] = [
  { target: "pay", title: "ابدأ من هنا", text: "عندما تدفع نقداً أو تسلّف أحداً، اضغط هنا وأدخل المبلغ. سيظهر رمز يمسحه الطرف الآخر." },
  { target: "receive", title: "عندما تستلم مبلغاً", text: "اضغط هنا وامسح الرمز الظاهر على هاتف من يدفع لك، ثم أكّد برقمك السري." },
  { target: "requests", title: "طلباتك", text: "هنا تجد كل معاملة تنتظر تأكيدك. يظهر عليها رقم عندما يصلك طلب جديد." },
];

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

  const canCreate = !user.isGuest;

  if (txs.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <LiveRefresh />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">مرحباً {firstName(user.fullName)}</h1>
          <p className="text-lg font-semibold">ماذا تريد أن تفعل؟</p>
          <p className="text-sm text-muted">اختر واحدة، وسنرشدك خطوة بخطوة.</p>
        </div>
        <QuickActions canCreate={canCreate} />
        <HowItWorks />
        <GuideBubbles steps={GUIDE} />
      </div>
    );
  }

  const [first, ...rest] = todo;
  const firstTurn = first ? myTurn(first, user.id)! : null;
  const firstOther = first ? counterpart(first, user.id) : null;

  return (
    <div className="flex flex-col gap-6">
      <LiveRefresh />
      <h1 className="text-2xl font-bold">مرحباً {firstName(user.fullName)}</h1>

      {first && firstTurn && firstOther && (
        <section aria-labelledby="your-turn" className="flex flex-col gap-2">
          <Link
            href={`/app/tx/${first.id}`}
            className={`flex flex-col gap-3 rounded-3xl p-5 text-white shadow-lg ${
              firstTurn.startsWith("dispute")
                ? "bg-gradient-to-l from-[#C2410C] to-[#9A3412] shadow-orange-900/20"
                : "bg-gradient-to-l from-[#F97066] to-[#E0544A] shadow-[#F97066]/30"
            }`}
          >
            <span id="your-turn" className="w-fit rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold">
              ● دورك الآن{todo.length > 1 ? ` · ${todo.length} طلبات` : ""}
            </span>
            <span className="flex items-end justify-between gap-3">
              <span className="flex min-w-0 flex-col gap-1">
                <b className="text-lg leading-7">{TURN_TEXT[firstTurn](firstName(firstOther.full_name))}</b>
                <span className="truncate text-sm opacity-90">
                  {first.reason} · {fmtTime(first.payer_confirmed_at ?? first.created_at)}
                </span>
              </span>
              <span className="shrink-0 text-2xl font-bold" dir="ltr">
                {formatKD(first.amount_fils)} <small className="text-sm">د.ك</small>
              </span>
            </span>
            <span className="flex h-12 items-center justify-center rounded-2xl bg-white font-bold text-[#B42318]">
              {TURN_BUTTON[firstTurn]}
            </span>
          </Link>
          {rest.slice(0, 2).map((t) => {
            const other = counterpart(t, user.id);
            const turn = myTurn(t, user.id)!;
            return (
              <Link
                key={t.id}
                href={`/app/tx/${t.id}`}
                className={`flex items-center gap-3 rounded-2xl border p-3 ${turn.startsWith("dispute") ? "border-dispute-line bg-dispute-bg" : "border-line"}`}
              >
                <Avatar id={other.id} name={other.full_name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{TURN_TEXT[turn](firstName(other.full_name))}</span>
                  <span className="truncate text-xs text-muted">{t.reason}</span>
                </span>
                <span className="font-bold" dir="ltr">
                  {formatKD(t.amount_fils)}
                </span>
                <span className="text-sm font-semibold text-brand">راجِع ←</span>
              </Link>
            );
          })}
          {todo.length > 3 && (
            <Link href="/app/requests" className="text-sm font-semibold text-brand">
              كل الطلبات ({todo.length})
            </Link>
          )}
        </section>
      )}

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
          <QuickActions canCreate={canCreate} />
          {todo.length === 0 && (
            <p className="rounded-2xl bg-ok-bg px-4 py-3 text-center text-sm font-semibold text-ok-ink">
              لا توجد طلبات بانتظارك ✓
            </p>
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
      <GuideBubbles steps={GUIDE} />
    </div>
  );
}
