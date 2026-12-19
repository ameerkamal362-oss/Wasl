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
import { SaveGuestBanner } from "@/components/SaveGuest";
import { InstallPrompt } from "@/components/InstallPrompt";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("الرئيسية") };
}

// Templates: translated with t(TURN_TEXT[turn], { name }).
const TURN_TEXT = {
  payer_hand_over: "تسليم مبلغ إلى {name}: اضغط «سلّمت» عند التسليم",
  receiver_confirm: "{name} يسلّمك مبلغاً: أكّد الاستلام",
  dispute_receiver: "نزاع مع {name}: يمكنك تأكيد الاستلام",
  dispute_payer: "نزاع مع {name}: هل استرجعت المبلغ؟",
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
  const [user, pin, t, lang] = await Promise.all([requireUser(), getPinStatus(), getT(), getLang()]);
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
  for (const x of txs) {
    if (x.kind !== "cash" || x.status !== "confirmed" || !x.confirmed_at) continue;
    if (monthKey(x.confirmed_at) !== thisMonth) continue;
    if (x.payer_id === user.id) cashPaid += x.amount_fils;
    else cashReceived += x.amount_fils;
  }
  const loans = loanSummaries(txs, user.id);
  const openLoans = loans.filter((l) => l.open > 0);
  const doneLoans = loans.filter((l) => l.open === 0);
  const todo = txs.filter((x) => myTurn(x, user.id));
  const recent = txs.filter((x) => !myTurn(x, user.id)).slice(0, 8);

  const canCreate = !user.isGuest;

  if (txs.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <LiveRefresh />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">{t("مرحباً {name}", { name: firstName(user.fullName) })}</h1>
          <p className="text-lg font-semibold">{t("ماذا تريد أن تفعل؟")}</p>
          <p className="text-sm text-muted">{t("اختر واحدة، وسنرشدك خطوة بخطوة.")}</p>
        </div>
        <QuickActions canCreate={canCreate} />
        {user.isGuest && <SaveGuestBanner />}
        <InstallPrompt />
        <HowItWorks guest={user.isGuest} />
        <GuideBubbles steps={GUIDE} userId={user.id} />
      </div>
    );
  }

  const [first, ...rest] = todo;
  const firstTurn = first ? myTurn(first, user.id)! : null;
  const firstOther = first ? counterpart(first, user.id) : null;

  return (
    <div className="flex flex-col gap-6">
      <LiveRefresh />
      <h1 className="text-2xl font-bold">{t("مرحباً {name}", { name: firstName(user.fullName) })}</h1>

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
              ● {t("دورك الآن")}{todo.length > 1 ? ` · ${t("{n} طلبات", { n: todo.length })}` : ""}
            </span>
            <span className="flex items-end justify-between gap-3">
              <span className="flex min-w-0 flex-col gap-1">
                <b className="text-lg leading-7">{t(TURN_TEXT[firstTurn], { name: firstName(firstOther.full_name) })}</b>
                <span className="truncate text-sm opacity-90">
                  <bdi>{first.reason}</bdi> · {fmtTime(first.payer_confirmed_at ?? first.created_at, lang)}
                </span>
              </span>
              <span className="shrink-0 text-2xl font-bold" dir="ltr">
                {formatKD(first.amount_fils)} <small className="text-sm">{t("د.ك")}</small>
              </span>
            </span>
            <span className="flex h-12 items-center justify-center rounded-2xl bg-white font-bold text-[#B42318]">
              {t(TURN_BUTTON[firstTurn])}
            </span>
          </Link>
          {rest.slice(0, 2).map((x) => {
            const other = counterpart(x, user.id);
            const turn = myTurn(x, user.id)!;
            return (
              <Link
                key={x.id}
                href={`/app/tx/${x.id}`}
                className={`flex items-center gap-3 rounded-2xl border p-3 ${turn.startsWith("dispute") ? "border-dispute-line bg-dispute-bg" : "border-line"}`}
              >
                <Avatar id={other.id} name={other.full_name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{t(TURN_TEXT[turn], { name: firstName(other.full_name) })}</span>
                  <span className="truncate text-xs text-muted">{x.reason}</span>
                </span>
                <span className="font-bold" dir="ltr">
                  {formatKD(x.amount_fils)}
                </span>
                <span className="text-sm font-semibold text-brand">{t("راجِع ←")}</span>
              </Link>
            );
          })}
          {todo.length > 3 && (
            <Link href="/app/requests" className="text-sm font-semibold text-brand">
              {t("كل الطلبات ({n})", { n: todo.length })}
            </Link>
          )}
        </section>
      )}

      <section aria-label={t("ملخص السلف")} className="grid gap-3 md:grid-cols-3">
        <div className="rounded-3xl bg-brand p-5 text-brand-ink md:col-span-1">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
            <div>
              <p className="text-sm opacity-85">{t("سلف لك عند الآخرين")}</p>
              <p className="text-2xl font-bold" dir="ltr">
                {formatKD(owedToMe)} <small className="text-sm">{t("د.ك")}</small>
              </p>
            </div>
            <div>
              <p className="text-sm opacity-85">{t("سلف عليك للآخرين")}</p>
              <p className="text-2xl font-bold" dir="ltr">
                {formatKD(iOwe)} <small className="text-sm">{t("د.ك")}</small>
              </p>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-white/15 px-3 py-2 text-sm">
            {t("الصافي:")} <b dir="ltr">{net > 0 ? "+" : ""}{formatKD(net)}</b> {t("د.ك")}{" "}
            {net > 0 ? t("لصالحك") : net < 0 ? t("عليك") : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/20 pt-3 text-sm">
            <p>
              <span className="block text-xs opacity-80">{t("دفعات نقدية هذا الشهر")}</span>
              <b dir="ltr">{formatKD(cashPaid)}</b> {t("د.ك")}
            </p>
            <p>
              <span className="block text-xs opacity-80">{t("مقبوضات نقدية هذا الشهر")}</span>
              <b dir="ltr">{formatKD(cashReceived)}</b> {t("د.ك")}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2">
          <QuickActions canCreate={canCreate} />
          {user.isGuest && <SaveGuestBanner />}
          {todo.length === 0 && (
            <p className="rounded-2xl bg-ok-bg px-4 py-3 text-center text-sm font-semibold text-ok-ink">
              {t("لا توجد طلبات بانتظارك ✓")}
            </p>
          )}
          <InstallPrompt />
        </div>
      </section>

      {loans.length > 0 && (
        <section aria-labelledby="loans" className="flex flex-col gap-2">
          <h2 id="loans" className="text-lg font-bold">{t("سلف مفتوحة")}</h2>
          {openLoans.length === 0 && (
            <p className="rounded-2xl bg-ok-bg p-4 text-center text-sm text-ok-ink">{t("تم سداد جميع السلف ✓")}</p>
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
                        · {l.iLent ? t("لك") : t("عليك")}
                      </span>
                    </span>
                    {l.overdue ? (
                      <span className="rounded-full bg-warn-bg px-2.5 py-0.5 text-xs font-semibold text-minus">{t("متأخرة")}</span>
                    ) : l.pending ? (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-brand">{t("دفعة قيد التأكيد")}</span>
                    ) : (
                      <span className="text-xs text-muted">{l.loan.due_date ? t("السداد {date}", { date: fmtDay(l.loan.due_date, lang) }) : l.loan.reason}</span>
                    )}
                  </span>
                  <span className="flex items-baseline justify-between">
                    <span className="text-sm text-muted">{t("المتبقي من {amount}", { amount: formatKD(l.loan.amount_fils) })}</span>
                    <span className="text-xl font-bold" dir="ltr">
                      {formatKD(l.open)} <small className="text-xs">{t("د.ك")}</small>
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
              <summary className="cursor-pointer font-semibold">{t("سلف مسددة ({n})", { n: doneLoans.length })}</summary>
              <ul className="mt-2 flex flex-col">
                {doneLoans.map((l) => (
                  <li key={l.loan.id}>
                    <Link href={`/app/tx/${l.loan.id}`} className="flex justify-between border-b border-line py-2">
                      <span>
                        {firstName(l.other.full_name)} · <bdi>{l.loan.reason}</bdi>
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
          <h2 id="recent" className="text-lg font-bold">{t("آخر المعاملات")}</h2>
          {recent.length > 0 && (
            <Link href="/app/requests" className="text-sm font-semibold text-brand">
              {t("عرض الكل")}
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="rounded-2xl bg-surface p-5 text-center text-sm text-muted">
            {t("لا توجد معاملات بعد. سيظهر إيصالك الأول هنا.")}
          </p>
        ) : (
          <div className="flex flex-col">
            {recent.map((x) => (
              <TxRow key={x.id} tx={x} me={user.id} />
            ))}
          </div>
        )}
      </section>
      {/* Never cover an urgent "your turn" card with the tour. */}
      {todo.length === 0 && <GuideBubbles steps={GUIDE} userId={user.id} />}
    </div>
  );
}
