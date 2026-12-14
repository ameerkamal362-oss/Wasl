import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";
import { counterpart, getLoan, getTrustStats, getTx, myTurn, type Tx } from "@/lib/tx";
import { amountWords, formatKD } from "@/lib/money";
import { firstName, fmtDateTime, fmtDay, fmtTime, hoursSince, receiptNo } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { LiveRefresh } from "@/components/LiveRefresh";
import { ShareReceipt } from "@/components/ShareReceipt";
import { KIND_LABEL } from "@/components/TxRow";
import { TxActions } from "./TxActions";
import { EmailOrGuest } from "@/components/GuestBadge";
import { TrustLine } from "@/components/TrustLine";
import { LoanPanel } from "./LoanPanel";

export const metadata: Metadata = { title: "المعاملة" };

const EVENT_LABEL: Record<string, string> = {
  created: "إنشاء الطلب",
  scanned: "مسح الرمز",
  payer_confirmed: "تأكيد التسليم",
  receiver_confirmed: "تأكيد الاستلام ✓",
  rejected: "رفض المعاملة",
  disputed: "رفض بعد التسليم (نزاع)",
  dispute_resolved: "تأكيد الاستلام وحل النزاع",
  cancelled: "إلغاء المعاملة",
  objection: "اعتراض",
  objection_reply: "ردّ على الاعتراض",
};

function Steps({ tx }: { tx: Tx }) {
  const doneCount = tx.status === "confirmed" ? 3 : tx.payer_confirmed_at ? 2 : 1;
  const names = ["الطلب", "التسليم", "الاستلام"];
  return (
    <ol className="flex items-start" aria-label="خطوات التأكيد">
      {names.map((n, i) => {
        const done = i < doneCount;
        const current = i === doneCount;
        return (
          <li key={n} className="flex flex-1 items-start">
            <span className="flex w-16 flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold ${
                  done
                    ? "border-brand bg-brand text-brand-ink"
                    : current
                      ? "border-brand text-brand"
                      : "border-line text-muted"
                }`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={`text-xs ${current ? "font-bold text-brand" : done ? "text-brand" : "text-muted"}`}>
                {n}
              </span>
            </span>
            {i < 2 && <span className={`mt-4 h-0.5 flex-1 ${i < doneCount - 1 ? "bg-brand" : "bg-line"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

export default async function TxPage({ params }: PageProps<"/app/tx/[id]">) {
  const { id } = await params;
  const [user, pin] = await Promise.all([requireUser(), getPinStatus()]);
  if (!pin.has_pin) redirect(`/app/pin?next=${encodeURIComponent(`/app/tx/${id}`)}`);
  const data = await getTx(id);
  if (!data) notFound();
  const { tx, events, objections } = data;

  const me = user.id;
  const iPay = tx.payer_id === me;
  const other = counterpart(tx, me);
  const otherFirst = firstName(other.full_name);
  const turn = myTurn(tx, me);
  const nameOf = (uid: string) => (uid === me ? "أنت" : firstName(other.full_name));
  const fromTo = iPay ? `منك إلى ${otherFirst}` : `من ${otherFirst} إليك`;
  const [stats, loan, parent] = await Promise.all([
    getTrustStats(other.id),
    tx.kind === "loan" && tx.status === "confirmed" ? getLoan(tx.id, me) : null,
    tx.kind === "repayment" && tx.parent_id ? getLoan(tx.parent_id, me) : null,
  ]);

  const headline =
    tx.kind === "repayment"
      ? iPay
        ? `أنت تسدّد إلى ${otherFirst}`
        : `${otherFirst} يسدّد لك`
      : tx.kind === "loan"
      ? iPay
        ? `أنت تُقرض ${otherFirst}`
        : `${otherFirst} يُقرضك`
      : iPay
        ? `أنت تسلّم ${otherFirst} مبلغاً نقدياً`
        : `${otherFirst} يسلّمك مبلغاً نقدياً`;

  const hoursSinceConfirm = tx.confirmed_at ? hoursSince(tx.confirmed_at) : Infinity;
  // One hour to object; after that the receipt is final.
  const canObject =
    tx.status === "confirmed" && hoursSinceConfirm < 1 && !objections.some((o) => o.user_id === me);
  const replyTo = objections.find((o) => o.user_id !== me && !o.reply)?.id ?? null;
  // Before "سلّمت" either side can back out; after it only the payer can.
  const canCancel = tx.status === "pending" && (!tx.payer_confirmed_at || iPay);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <LiveRefresh
        txId={tx.id}
        poll={tx.status === "pending" || tx.status === "disputed" ? 4000 : undefined}
      />
      <div className="flex items-center gap-3">
        <Link
          href="/app"
          aria-label="رجوع"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <h1 className="flex-1 text-xl font-bold">
          {tx.status === "confirmed" ? "الإيصال" : tx.status === "disputed" ? "إيصال متنازع عليه" : KIND_LABEL[tx.kind]}
        </h1>
        <StatusBadge tx={tx} />
      </div>

      {tx.status === "pending" && <Steps tx={tx} />}

      <section
        className={`flex flex-col items-center gap-1 rounded-3xl p-5 text-center ${
          tx.status === "confirmed"
            ? "border-2 border-brand"
            : tx.status === "disputed"
              ? "border-2 border-dispute-line bg-dispute-bg"
              : "bg-surface"
        }`}
      >
        {tx.status === "confirmed" && (
          <span className="mb-1 rounded-full bg-ok-bg px-3 py-1 text-sm font-semibold text-ok-ink">
            ✓ أكّده الطرفان
          </span>
        )}
        <span className="text-muted">
          {tx.status === "pending" ? headline : fromTo}
        </span>
        <span className="text-5xl leading-tight font-bold" dir="ltr">
          {formatKD(tx.amount_fils)} <small className="text-xl">د.ك</small>
        </span>
        <span className="font-semibold text-brand">{amountWords(tx.amount_fils)}</span>
        <span className="text-sm text-muted">
          {KIND_LABEL[tx.kind]} · {tx.reason} · {fmtDateTime(tx.created_at)}
        </span>
        {tx.due_date && <span className="text-sm text-muted">موعد السداد: {fmtDay(tx.due_date)}</span>}
      </section>

      {loan && <LoanPanel s={loan.summary} repayments={loan.repayments} otherFirst={otherFirst} />}

      {parent && (
        <Link
          href={`/app/tx/${parent.summary.loan.id}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-line p-4 text-sm"
        >
          <span className="flex flex-col">
            <span className="font-semibold">سداد من سلفة «{parent.summary.loan.reason}»</span>
            <span className="text-muted">
              السلفة <b dir="ltr">{formatKD(parent.summary.loan.amount_fils)}</b> · المتبقي{" "}
              {tx.status === "confirmed" ? "حالياً" : "قبل هذه الدفعة"} <b dir="ltr">{formatKD(parent.summary.open)}</b>
              {tx.status === "pending" && (
                <>
                  {" "}
                  · وبعدها <b dir="ltr">{formatKD(Math.max(0, parent.summary.open - tx.amount_fils))}</b>
                </>
              )}
            </span>
          </span>
          <span className="shrink-0 font-semibold text-brand">السلفة ←</span>
        </Link>
      )}

      {tx.status === "pending" && <TrustLine stats={stats} name={otherFirst} />}

      {/* What's happening now */}
      {tx.status === "pending" && turn === null && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7" role="status">
          {iPay
            ? `بانتظار تأكيد ${otherFirst} للاستلام. لا تغادر قبل ظهور التأكيد هنا على هاتفك.`
            : `بانتظار تأكيد ${otherFirst} للتسليم، ثم تؤكد أنت الاستلام.`}
          <span className="mt-1 block text-xs text-muted">تتحدّث الصفحة تلقائياً</span>
        </p>
      )}
      {turn === "payer_hand_over" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7">
          اضغط «سلّمت» لحظة تسليم المبلغ، ولا تغادر قبل ظهور رسالة:{" "}
          <b>أكّد {otherFirst} الاستلام</b>
          <span className="mt-2 block text-xs text-muted">
            تأكّد أن الشخص الذي أمامك هو <b>{other.full_name}</b>{" "}
            {other.email ? <>(<span dir="ltr">{other.email}</span>)</> : "(حساب ضيف بلا بريد إلكتروني، تحقّق من هويته بنفسك)"}
          </span>
        </p>
      )}
      {turn === "receiver_confirm" && (
        <div className="flex flex-col gap-2">
          <p className="rounded-2xl bg-ok-bg px-4 py-2 text-center text-sm text-ok-ink">
            ✓ أكّد {otherFirst} التسليم · {fmtTime(tx.payer_confirmed_at!)}
          </p>
          <p className="rounded-2xl bg-warn-bg px-4 py-2 text-center text-sm leading-7 text-warn-ink">
            لا تؤكد إلا بعد <b>استلام المبلغ وعدّه</b>.
            {tx.kind === "cash" && " إذا تأجّل الدفع فسجّلها سلفة وليست دفعة نقدية."}
          </p>
        </div>
      )}

      {tx.status === "disputed" && (
        <section className="flex flex-col gap-2" aria-label="إفادة الطرفين">
          <div className="rounded-2xl bg-ok-bg p-3 text-sm text-ok-ink">
            <b>{nameOf(tx.payer_id)}:</b> تأكيد تسليم {formatKD(tx.amount_fils)} د.ك
            <span className="block text-xs opacity-80">{fmtDateTime(tx.payer_confirmed_at!)} · بالرقم السري</span>
          </div>
          <div className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
            <b>{nameOf(tx.receiver_id)}:</b> رفض الاستلام: «{tx.reject_reason}»
            <span className="block text-xs opacity-80">{fmtDateTime(tx.rejected_at!)} · بالرقم السري</span>
          </div>
          <p className="rounded-2xl bg-surface p-3 text-center text-sm text-muted">
            <b>لا تُحتسب</b> هذه المعاملة في الأرصدة حتى يُحلّ النزاع. يرى الطرفان السجل نفسه، ولا يمكن حذفه.
          </p>
        </section>
      )}

      {tx.status === "rejected" && (
        <p className="rounded-2xl bg-warn-bg p-4 text-center text-sm text-warn-ink" role="status">
          {tx.receiver_id === me ? "رفضتَ" : `رفض ${nameOf(tx.receiver_id)}`} الطلب: «{tx.reject_reason}». لم يُحتسب أي مبلغ.
        </p>
      )}
      {tx.status === "cancelled" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm text-muted" role="status">
          {tx.cancelled_by ? (tx.cancelled_by === me ? "ألغيتَ المعاملة" : `ألغى ${nameOf(tx.cancelled_by)} المعاملة`) : "أُلغيت المعاملة"}
          {tx.cancel_reason ? `: «${tx.cancel_reason}»` : ""}
          {tx.cancelled_at ? ` · ${fmtDateTime(tx.cancelled_at)}` : ""}. لم يُحتسب أي مبلغ.
        </p>
      )}

      {tx.status === "confirmed" && (
        <section className="flex flex-col gap-3" aria-label="تفاصيل الإيصال">
          <dl className="divide-y divide-line rounded-2xl border border-line">
            {[
              ["رقم الإيصال", <span dir="ltr" key="n">{receiptNo(tx.receipt_seq, tx.created_at)}</span>],
              ["الدافع", <PersonCell key="p" name={tx.payer.full_name} email={tx.payer.email} />],
              ["المستلم", <PersonCell key="r" name={tx.receiver.full_name} email={tx.receiver.email} />],
              ["وقت التسليم", fmtDateTime(tx.payer_confirmed_at!)],
              ["وقت الاستلام", fmtDateTime(tx.receiver_confirmed_at!)],
              ["طريقة التأكيد", "الرقم السري للطرفين عند التسليم"],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-muted">{k}</dt>
                <dd className="text-end font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {objections.map((o) => (
            <p key={o.id} className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
              ⚠ اعتراض · <b>{nameOf(o.user_id)}</b>: «{o.reason}» · {fmtDateTime(o.created_at)}
              <span className="block text-xs opacity-80">
                يبقى الإيصال مؤكداً. الاعتراض ملاحظة يراها الطرفان، علماً بأن صاحبها أكّد الإيصال برقمه السري قبل ذلك.
              </span>
              {o.reply && (
                <span className="mt-2 block rounded-xl bg-card p-2 text-ink">
                  ↩ ردّ · <b>{nameOf(o.reply.user_id)}</b>: «{o.reply.reply}» · {fmtDateTime(o.reply.created_at)}
                </span>
              )}
            </p>
          ))}
          <ShareReceipt code={tx.verify_code} number={receiptNo(tx.receipt_seq, tx.created_at)} />
          <p className="text-center text-xs text-muted">
            لا يمكن تعديل هذا الإيصال أو حذفه. وصل سجلّ بين طرفين، وليس عقداً قانونياً.
          </p>
        </section>
      )}

      <TxActions
        key={`${tx.status}-${tx.payer_confirmed_at ?? ""}`}
        id={tx.id}
        amountFils={tx.amount_fils}
        turn={turn}
        otherName={otherFirst}
        canCancel={canCancel}
        canObject={canObject}
        objectMinutesLeft={Math.max(1, Math.ceil((1 - hoursSinceConfirm) * 60))}
        replyTo={replyTo}
      />

      <details className="rounded-2xl border border-line p-4 text-sm">
        <summary className="cursor-pointer font-semibold">سجل المعاملة</summary>
        <ol className="mt-3 flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id} className="flex justify-between gap-3">
              <span>
                <b>{nameOf(e.actor_id)}</b> · {EVENT_LABEL[e.event] ?? e.event}
                {e.note ? `: «${e.note}»` : ""}
              </span>
              <span className="shrink-0 text-muted">{fmtDateTime(e.created_at)}</span>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

function PersonCell({ name, email }: { name: string; email: string | null }) {
  return (
    <span className="flex flex-col">
      <span>{name}</span>
      <EmailOrGuest email={email} className="text-xs" />
    </span>
  );
}
