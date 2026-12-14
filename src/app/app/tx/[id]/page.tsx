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
  created: "انعمل الطلب",
  scanned: "مسح الكود",
  payer_confirmed: "كبس «سلّمت»",
  receiver_confirmed: "كبس «استلمت» ✓",
  rejected: "رفض",
  disputed: "رفض بعد «سلّمت» ← نزاع",
  dispute_resolved: "أكّد الاستلام وانحل النزاع",
  cancelled: "ألغى المعاملة",
  objection: "اعترض",
  objection_reply: "رد على الاعتراض",
};

function Steps({ tx }: { tx: Tx }) {
  const doneCount = tx.status === "confirmed" ? 3 : tx.payer_confirmed_at ? 2 : 1;
  const names = ["انطلب", "سلّمت", "استلمت"];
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
  const nameOf = (uid: string) => (uid === me ? "إنت" : firstName(other.full_name));
  const [stats, loan, parent] = await Promise.all([
    getTrustStats(other.id),
    tx.kind === "loan" && tx.status === "confirmed" ? getLoan(tx.id, me) : null,
    tx.kind === "repayment" && tx.parent_id ? getLoan(tx.parent_id, me) : null,
  ]);

  const headline =
    tx.kind === "repayment"
      ? iPay
        ? `إنت بترجّع ل${otherFirst}`
        : `${otherFirst} بيرجّعلك`
      : tx.kind === "loan"
      ? iPay
        ? `إنت بتسلّف ${otherFirst}`
        : `${otherFirst} بيسلّفك`
      : iPay
        ? `إنت بتسلّم ${otherFirst} كاش`
        : `${otherFirst} بيسلّمك كاش`;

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
          {tx.status === "confirmed" ? "الوصل" : tx.status === "disputed" ? "وصل متنازع عليه" : KIND_LABEL[tx.kind]}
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
            ✓ أكّده الطرفين
          </span>
        )}
        <span className="text-muted">
          {tx.status === "pending" ? headline : `من ${nameOf(tx.payer_id)} إلى ${nameOf(tx.receiver_id)}`}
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
              السلفة <b dir="ltr">{formatKD(parent.summary.loan.amount_fils)}</b> · الباقي{" "}
              {tx.status === "confirmed" ? "هلأ" : "قبل هالدفعة"} <b dir="ltr">{formatKD(parent.summary.open)}</b>
              {tx.status === "pending" && (
                <>
                  {" "}
                  · بعدها <b dir="ltr">{formatKD(Math.max(0, parent.summary.open - tx.amount_fils))}</b>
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
            ? `بانتظار ${otherFirst} يكبس «استلمت». ما تترك الفلوس قبل ما يتأكد هون على موبايلك.`
            : `بانتظار ${otherFirst} يكبس «سلّمت» وقت التسليم. بعدها بتأكد إنت.`}
          <span className="mt-1 block text-xs text-muted">الصفحة بتتحدث لحالها</span>
        </p>
      )}
      {turn === "payer_hand_over" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7">
          اكبس «سلّمت» وإنت بتعطيه الفلوس. ما تترك الكاش قبل ما يطلعلك:{" "}
          <b>{otherFirst} أكّد الاستلام</b>
          <span className="mt-2 block text-xs text-muted">
            تأكد إن اللي قدامك هو <b>{other.full_name}</b>{" "}
            {other.email ? <>(<span dir="ltr">{other.email}</span>)</> : "(ضيف بدون إيميل، تأكد منه بعينك)"}
          </span>
        </p>
      )}
      {turn === "receiver_confirm" && (
        <div className="flex flex-col gap-2">
          <p className="rounded-2xl bg-ok-bg px-4 py-2 text-center text-sm text-ok-ink">
            ✓ {otherFirst} قال «سلّمت» · {fmtTime(tx.payer_confirmed_at!)}
          </p>
          <p className="rounded-2xl bg-warn-bg px-4 py-2 text-center text-sm leading-7 text-warn-ink">
            لا تأكد إلا والفلوس <b>بإيدك ومعدودة</b>.
            {tx.kind === "cash" && " «بدفعلك بكرة» = سلفة، مش كاش."}
          </p>
        </div>
      )}

      {tx.status === "disputed" && (
        <section className="flex flex-col gap-2" aria-label="كلام الطرفين">
          <div className="rounded-2xl bg-ok-bg p-3 text-sm text-ok-ink">
            <b>{nameOf(tx.payer_id)}:</b> سلّمت {formatKD(tx.amount_fils)} د.ك
            <span className="block text-xs opacity-80">{fmtDateTime(tx.payer_confirmed_at!)} · بالرقم السري</span>
          </div>
          <div className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
            <b>{nameOf(tx.receiver_id)}:</b> رفض: «{tx.reject_reason}»
            <span className="block text-xs opacity-80">{fmtDateTime(tx.rejected_at!)} · بالرقم السري</span>
          </div>
          <p className="rounded-2xl bg-surface p-3 text-center text-sm text-muted">
            المعاملة <b>ما بتنحسب</b> بالأرصدة لحد ما تنحل. الطرفين شايفين نفس السجل، وما بينحذف.
          </p>
        </section>
      )}

      {tx.status === "rejected" && (
        <p className="rounded-2xl bg-warn-bg p-4 text-center text-sm text-warn-ink" role="status">
          {tx.receiver_id === me ? "إنت رفضت" : `${nameOf(tx.receiver_id)} رفض`} الطلب: «{tx.reject_reason}». ما في فلوس انحسبت.
        </p>
      )}
      {tx.status === "cancelled" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm text-muted" role="status">
          {tx.cancelled_by ? (tx.cancelled_by === me ? "إنت ألغيت المعاملة" : `${nameOf(tx.cancelled_by)} ألغى المعاملة`) : "المعاملة انلغت"}
          {tx.cancel_reason ? `: «${tx.cancel_reason}»` : ""}
          {tx.cancelled_at ? ` · ${fmtDateTime(tx.cancelled_at)}` : ""}. ما في فلوس انحسبت.
        </p>
      )}

      {tx.status === "confirmed" && (
        <section className="flex flex-col gap-3" aria-label="تفاصيل الوصل">
          <dl className="divide-y divide-line rounded-2xl border border-line">
            {[
              ["رقم الوصل", <span dir="ltr" key="n">{receiptNo(tx.receipt_seq, tx.created_at)}</span>],
              ["الدافع", <PersonCell key="p" name={tx.payer.full_name} email={tx.payer.email} />],
              ["المستلم", <PersonCell key="r" name={tx.receiver.full_name} email={tx.receiver.email} />],
              ["«سلّمت»", fmtDateTime(tx.payer_confirmed_at!)],
              ["«استلمت»", fmtDateTime(tx.receiver_confirmed_at!)],
              ["طريقة التأكيد", "رقم سري من الطرفين لحظة التسليم"],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-muted">{k}</dt>
                <dd className="text-end font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {objections.map((o) => (
            <p key={o.id} className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
              ⚠ <b>{nameOf(o.user_id)}</b> اعترض: «{o.reason}» · {fmtDateTime(o.created_at)}
              <span className="block text-xs opacity-80">
                الوصل بيضل مؤكد. الاعتراض ملاحظة ظاهرة للطرفين، وصاحبها أكّد الوصل برقمه السري قبلها.
              </span>
              {o.reply && (
                <span className="mt-2 block rounded-xl bg-card p-2 text-ink">
                  ↩ <b>{nameOf(o.reply.user_id)}</b> رد: «{o.reply.reply}» · {fmtDateTime(o.reply.created_at)}
                </span>
              )}
            </p>
          ))}
          <ShareReceipt code={tx.verify_code} number={receiptNo(tx.receipt_seq, tx.created_at)} />
          <p className="text-center text-xs text-muted">
            هاد الوصل ما بينعدل ولا بينمسح. وصل سجل بين طرفين، مش عقد قانوني.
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
                <b>{nameOf(e.actor_id)}</b> {EVENT_LABEL[e.event] ?? e.event}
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
