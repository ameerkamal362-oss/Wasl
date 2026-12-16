import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";
import { counterpart, getLoan, getTrustStats, getTx, myTurn } from "@/lib/tx";
import { amountWords, formatKD } from "@/lib/money";
import { firstName, fmtDateTime, fmtDay, fmtTime, hoursSince, receiptNo } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { LiveRefresh } from "@/components/LiveRefresh";
import { ShareReceipt } from "@/components/ShareReceipt";
import { KIND_LABEL } from "@/lib/labels";
import { TxActions } from "./TxActions";
import { passkeysEnabled } from "@/lib/passkey";
import { createClient } from "@/lib/supabase/server";
import { EmailOrGuest } from "@/components/GuestBadge";
import { TrustLine } from "@/components/TrustLine";
import { LoanPanel } from "./LoanPanel";
import { StageCard } from "./StageCard";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("المعاملة") };
}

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

async function countPasskeys() {
  const supabase = await createClient();
  const { count } = await supabase.from("passkeys").select("id", { count: "exact", head: true });
  return (count ?? 0) > 0;
}

export default async function TxPage({ params }: PageProps<"/app/tx/[id]">) {
  const { id } = await params;
  const [user, pin, t, lang] = await Promise.all([requireUser(), getPinStatus(), getT(), getLang()]);
  if (!pin.has_pin) redirect(`/app/pin?next=${encodeURIComponent(`/app/tx/${id}`)}`);
  const data = await getTx(id);
  if (!data) notFound();
  const { tx, events, objections } = data;

  const me = user.id;
  const iPay = tx.payer_id === me;
  const other = counterpart(tx, me);
  const otherFirst = firstName(other.full_name);
  const turn = myTurn(tx, me);
  const nameOf = (uid: string) => (uid === me ? t("أنت") : firstName(other.full_name));
  const fromTo = t(iPay ? "منك إلى {name}" : "من {name} إليك", { name: otherFirst });
  const [stats, loan, parent, hasPasskey] = await Promise.all([
    getTrustStats(other.id),
    tx.kind === "loan" && tx.status === "confirmed" ? getLoan(tx.id, me) : null,
    tx.kind === "repayment" && tx.parent_id ? getLoan(tx.parent_id, me) : null,
    passkeysEnabled() && !user.isGuest ? countPasskeys() : false,
  ]);

  const headline = t(
    tx.kind === "repayment"
      ? iPay
        ? "أنت تسدّد إلى {name}"
        : "{name} يسدّد لك"
      : tx.kind === "loan"
        ? iPay
          ? "أنت تُسلِّف {name}"
          : "{name} يُسلِّفك"
        : iPay
          ? "أنت تسلّم {name} مبلغاً نقدياً"
          : "{name} يسلّمك مبلغاً نقدياً",
    { name: otherFirst },
  );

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
          aria-label={t("رجوع")}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="ltr:-scale-x-100">
            <path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <h1 className="flex-1 text-xl font-bold">
          {t(tx.status === "confirmed" ? "الإيصال" : tx.status === "disputed" ? "إيصال متنازع عليه" : KIND_LABEL[tx.kind])}
        </h1>
        <StatusBadge tx={tx} />
      </div>

      {tx.status === "pending" && <StageCard tx={tx} iPay={iPay} other={otherFirst} />}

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
            {t("✓ أكّده الطرفان")}
          </span>
        )}
        <span className="text-muted">
          {tx.status === "pending" ? headline : fromTo}
        </span>
        <span className="text-5xl leading-tight font-bold" dir="ltr">
          {formatKD(tx.amount_fils)} <small className="text-xl">{t("د.ك")}</small>
        </span>
        <span className="font-semibold text-brand">{amountWords(tx.amount_fils, lang)}</span>
        <span className="text-sm text-muted">
          {t(KIND_LABEL[tx.kind])} · <bdi>{tx.reason}</bdi> · {fmtDateTime(tx.created_at, lang)}
        </span>
        {tx.due_date && <span className="text-sm text-muted">{t("موعد السداد: {date}", { date: fmtDay(tx.due_date, lang) })}</span>}
      </section>

      {loan && <LoanPanel s={loan.summary} repayments={loan.repayments} otherFirst={otherFirst} />}

      {parent && (
        <Link
          href={`/app/tx/${parent.summary.loan.id}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-line p-4 text-sm"
        >
          <span className="flex flex-col">
            <span className="font-semibold">{t("سداد من سلفة «{reason}»", { reason: parent.summary.loan.reason })}</span>
            <span className="text-muted">
              {t("السلفة")} <b dir="ltr">{formatKD(parent.summary.loan.amount_fils)}</b> ·{" "}
              {t(tx.status === "confirmed" ? "المتبقي حالياً" : "المتبقي قبل هذه الدفعة")} <b dir="ltr">{formatKD(parent.summary.open)}</b>
              {tx.status === "pending" && (
                <>
                  {" "}
                  · {t("وبعدها")} <b dir="ltr">{formatKD(Math.max(0, parent.summary.open - tx.amount_fils))}</b>
                </>
              )}
            </span>
          </span>
          <span className="shrink-0 font-semibold text-brand">{t("السلفة ←")}</span>
        </Link>
      )}

      {tx.status === "pending" && <TrustLine stats={stats} name={otherFirst} />}

      {/* What's happening now */}
      {turn === "payer_hand_over" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7">
          {t("اضغط «سلّمت» لحظة تسليم المبلغ، ولا تغادر قبل ظهور رسالة:")}{" "}
          <b>{t("أكّد {name} الاستلام", { name: otherFirst })}</b>
          <span className="mt-2 block text-xs text-muted">
            {t("تأكّد أن الشخص الذي أمامك هو")} <b><bdi>{other.full_name}</bdi></b>{" "}
            {other.email ? <>(<span dir="ltr">{other.email}</span>)</> : t("(حساب ضيف بلا بريد إلكتروني، تحقّق من هويته بنفسك)")}
          </span>
        </p>
      )}
      {turn === "receiver_confirm" && (
        <div className="flex flex-col gap-2">
          <p className="rounded-2xl bg-ok-bg px-4 py-2 text-center text-sm text-ok-ink">
            ✓ {t("أكّد {name} التسليم", { name: otherFirst })} · {fmtTime(tx.payer_confirmed_at!, lang)}
          </p>
          <p className="rounded-2xl bg-warn-bg px-4 py-2 text-center text-sm leading-7 text-warn-ink">
            {t("لا تؤكد إلا بعد استلام المبلغ وعدّه.")}
            {tx.kind === "cash" && ` ${t("إذا تأجّل الدفع فسجّلها سلفة وليست دفعة نقدية.")}`}
          </p>
        </div>
      )}

      {tx.status === "disputed" && (
        <section className="flex flex-col gap-2" aria-label={t("إفادة الطرفين")}>
          <div className="rounded-2xl bg-ok-bg p-3 text-sm text-ok-ink">
            <b>{nameOf(tx.payer_id)}:</b> {t("تأكيد تسليم {amount} د.ك", { amount: formatKD(tx.amount_fils) })}
            <span className="block text-xs opacity-80">{fmtDateTime(tx.payer_confirmed_at!, lang)} · {t("بالرقم السري")}</span>
          </div>
          <div className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
            <b>{nameOf(tx.receiver_id)}:</b> {t("رفض الاستلام:")} «{tx.reject_reason}»
            <span className="block text-xs opacity-80">{fmtDateTime(tx.rejected_at!, lang)} · {t("بالرقم السري")}</span>
          </div>
          <p className="rounded-2xl bg-surface p-3 text-center text-sm text-muted">
            {t("لا تُحتسب هذه المعاملة في الأرصدة حتى يُحلّ النزاع. يرى الطرفان السجل نفسه، ولا يمكن حذفه.")}
          </p>
        </section>
      )}

      {tx.status === "rejected" && (
        <p className="rounded-2xl bg-warn-bg p-4 text-center text-sm text-warn-ink" role="status">
          {tx.receiver_id === me
            ? t("رفضتَ الطلب: «{reason}».", { reason: tx.reject_reason ?? "" })
            : t("رفض {name} الطلب: «{reason}».", { name: nameOf(tx.receiver_id), reason: tx.reject_reason ?? "" })}{" "}
          {t("لم يُحتسب أي مبلغ.")}
        </p>
      )}
      {tx.status === "cancelled" && (
        <p className="rounded-2xl bg-surface p-4 text-center text-sm text-muted" role="status">
          {tx.cancelled_by
            ? tx.cancelled_by === me
              ? t("ألغيتَ المعاملة")
              : t("ألغى {name} المعاملة", { name: nameOf(tx.cancelled_by) })
            : t("أُلغيت المعاملة")}
          {tx.cancel_reason ? `: «${t(tx.cancel_reason)}»` : ""}
          {tx.cancelled_at ? ` · ${fmtDateTime(tx.cancelled_at, lang)}` : ""}. {t("لم يُحتسب أي مبلغ.")}
        </p>
      )}

      {tx.status === "confirmed" && (
        <section className="flex flex-col gap-3" aria-label={t("تفاصيل الإيصال")}>
          <dl className="divide-y divide-line rounded-2xl border border-line">
            {[
              ["رقم الإيصال", <span dir="ltr" key="n">{receiptNo(tx.receipt_seq, tx.created_at)}</span>],
              ["الدافع", <PersonCell key="p" name={tx.payer.full_name} email={tx.payer.email} />],
              ["المستلم", <PersonCell key="r" name={tx.receiver.full_name} email={tx.receiver.email} />],
              ["وقت التسليم", fmtDateTime(tx.payer_confirmed_at!, lang)],
              ["وقت الاستلام", fmtDateTime(tx.receiver_confirmed_at!, lang)],
              ["طريقة التأكيد", t("الرقم السري للطرفين عند التسليم")],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-muted">{t(String(k))}</dt>
                <dd className="text-end font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {objections.map((o) => (
            <p key={o.id} className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
              ⚠ {t("اعتراض")} · <b>{nameOf(o.user_id)}</b>: «<bdi>{o.reason}</bdi>» · {fmtDateTime(o.created_at, lang)}
              <span className="block text-xs opacity-80">
                {t("يبقى الإيصال مؤكداً. الاعتراض ملاحظة يراها الطرفان، علماً بأن صاحبها أكّد الإيصال برقمه السري قبل ذلك.")}
              </span>
              {o.reply && (
                <span className="mt-2 block rounded-xl bg-card p-2 text-ink">
                  ↩ {t("ردّ")} · <b>{nameOf(o.reply.user_id)}</b>: «{o.reply.reply}» · {fmtDateTime(o.reply.created_at, lang)}
                </span>
              )}
            </p>
          ))}
          <ShareReceipt
            receipt={{
              code: tx.verify_code,
              number: receiptNo(tx.receipt_seq, tx.created_at),
              amount: formatKD(tx.amount_fils),
              words: amountWords(tx.amount_fils, lang),
              kind: t(KIND_LABEL[tx.kind]),
              reason: tx.reason,
              payer: { name: tx.payer.full_name, email: tx.payer.email },
              receiver: { name: tx.receiver.full_name, email: tx.receiver.email },
              handedAt: fmtDateTime(tx.payer_confirmed_at!, lang),
              receivedAt: fmtDateTime(tx.receiver_confirmed_at!, lang),
              objections: objections.length,
            }}
          />
          <p className="text-center text-xs text-muted">
            {t("لا يمكن تعديل هذا الإيصال أو حذفه.")} {t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}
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
        passkey={hasPasskey}
      />

      <details className="rounded-2xl border border-line p-4 text-sm">
        <summary className="cursor-pointer font-semibold">{t("سجل المعاملة")}</summary>
        <ol className="mt-3 flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id} className="flex justify-between gap-3">
              <span>
                <b>{nameOf(e.actor_id)}</b> · {EVENT_LABEL[e.event] ? t(EVENT_LABEL[e.event]) : e.event}
                {e.note ? `: «${e.note}»` : ""}
              </span>
              <span className="shrink-0 text-muted">{fmtDateTime(e.created_at, lang)}</span>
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
