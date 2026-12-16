"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PinPad } from "@/components/PinPad";
import { SuccessShield } from "@/components/SuccessShield";
import { haptic } from "@/lib/haptic";
import { formatKD } from "@/lib/money";
import type { MyTurn } from "@/lib/tx";
import { CANCEL_REASONS } from "@/lib/claim";
import { useT } from "@/lib/i18n/client";
import { cancelTx, confirmTx, objectTx, rejectTx, replyObjection, type ActionResult, type Approval } from "./actions";
import { PasskeyButton } from "@/components/PasskeyButton";

type Op = "confirm" | "reject" | "cancel" | "object" | "reply";

type Props = {
  id: string;
  amountFils: number;
  turn: MyTurn;
  otherName: string;
  canCancel: boolean;
  canObject: boolean;
  objectMinutesLeft: number;
  /** An objection by the other side that I haven't answered yet. */
  replyTo: number | null;
  /** The user turned on Face ID / fingerprint. */
  passkey?: boolean;
};

const OP_TITLE: Record<Op, string> = {
  confirm: "",
  reject: "سبب الرفض",
  cancel: "إلغاء المعاملة",
  object: "اعتراض على الإيصال",
  reply: "الردّ على الاعتراض",
};

export function TxActions(p: Props) {
  const router = useRouter();
  const t = useT();
  const amount = `${formatKD(p.amountFils)} ${t("د.ك")}`;
  const primary: Op | null =
    p.turn === "payer_hand_over" || p.turn === "receiver_confirm" ? "confirm" : null;

  const [op, setOp] = useState<Op | null>(primary);
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const needsReason = op === "reject" || op === "object" || op === "reply";

  const confirmLabel =
    p.turn === "payer_hand_over"
      ? `${t("سلّمت")} ${amount}`
      : p.turn === "receiver_confirm"
        ? `${t("استلمت")} ${amount}`
        : p.turn === "dispute_receiver"
          ? `${t("استلمت")} ${amount}`
          : "";

  const submitLabel =
    op === "confirm"
      ? confirmLabel
      : t(
          op === "reject"
            ? "رفض"
            : op === "cancel"
              ? p.turn === "dispute_payer"
                ? "استرجعت المبلغ"
                : "إلغاء المعاملة"
              : op === "reply"
                ? "إرسال الرد"
                : "إرسال الاعتراض",
        );

  function choose(next: Op | null) {
    setOp(next);
    setReason("");
    setPin("");
    setError(null);
  }

  function submit(approval: Approval = pin) {
    if (!op) return;
    setError(null);
    start(async () => {
      let res: ActionResult;
      if (op === "confirm") res = await confirmTx(p.id, p.amountFils, approval);
      else if (op === "reject") res = await rejectTx(p.id, reason, approval);
      else if (op === "cancel") res = await cancelTx(p.id, approval, p.turn === "dispute_payer" ? "" : reason);
      else if (op === "reply" && p.replyTo !== null) res = await replyObjection(p.id, p.replyTo, reason, approval);
      else res = await objectTx(p.id, reason, approval);
      setPin("");
      if (!res.ok) {
        setError(res.error ? t(res.error) : null);
        return;
      }
      haptic(res.status === "confirmed" ? [30, 60, 30] : 25);
      setDone(
        t(
          res.status === "confirmed"
            ? "تم تأكيد الإيصال من الطرفين"
            : op === "confirm"
              ? "تم تأكيد التسليم. بانتظار تأكيد {name} للاستلام"
              : op === "object"
                ? "تم تسجيل اعتراضك، ويمكن ل{name} الردّ عليه"
                : op === "reply"
                  ? "تم تسجيل ردّك، وسيظهر ل{name}"
                  : op === "cancel"
                    ? "تم إلغاء المعاملة، وسيظهر ذلك ل{name}"
                    : op === "reject"
                      ? "تم الرفض، وسيظهر السبب ل{name}"
                      : "تم",
          { name: p.otherName },
        ),
      );
      setOp(null);
      setTimeout(() => router.refresh(), res.status === "confirmed" ? 1400 : 600);
    });
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
        <SuccessShield />
        <p className="text-lg font-bold">{done}</p>
      </div>
    );
  }

  // Buttons that open a PIN step.
  if (!op) {
    const buttons: { op: Op; label: string; style: "primary" | "soft" | "warn" }[] = [];
    if (p.turn === "dispute_receiver") buttons.push({ op: "confirm", label: `${t("أخطأت في العدّ:")} ${confirmLabel}`, style: "primary" });
    if (p.turn === "dispute_payer") buttons.push({ op: "cancel", label: t("استرجعت المبلغ (إلغاء المعاملة)"), style: "soft" });
    if (p.canCancel && p.turn !== "dispute_payer") buttons.push({ op: "cancel", label: t("إلغاء الطلب"), style: "soft" });
    if (p.replyTo !== null) buttons.push({ op: "reply", label: t("الردّ على اعتراض {name}", { name: p.otherName }), style: "primary" });
    if (p.canObject) buttons.push({ op: "object", label: t("اعتراض (متبقٍ {n} دقيقة)", { n: p.objectMinutesLeft }), style: "warn" });
    if (primary) buttons.unshift({ op: primary, label: confirmLabel, style: "primary" });
    if (!buttons.length) return null;
    return (
      <div className="flex flex-col gap-2">
        {buttons.map((b) => (
          <button
            key={b.op + b.label}
            type="button"
            onClick={() => choose(b.op)}
            className={`h-13 rounded-2xl font-semibold ${
              b.style === "primary"
                ? "bg-brand text-brand-ink"
                : b.style === "warn"
                  ? "border border-warn-ink/30 bg-warn-bg text-warn-ink"
                  : "border border-line bg-card text-ink"
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {OP_TITLE[op] && <p className="text-lg font-bold">{t(OP_TITLE[op])}</p>}
      {op === "object" && (
        <p className="max-w-xs text-center text-sm text-muted">
          {t("يبقى الإيصال مؤكداً ومحتسباً. يظهر اعتراضك للطرفين، ويمكن ل{name} الردّ عليه، ويُسجَّل في سجلك.", { name: p.otherName })}
        </p>
      )}
      {needsReason && (
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          rows={2}
          placeholder={t(
            op === "reject"
              ? "مثال: المبلغ ناقص 5 دنانير"
              : op === "reply"
                ? "مثال: عددنا المبلغ معاً عند التسليم"
                : "ما المشكلة في الإيصال؟",
          )}
          aria-label={t("السبب")}
          className="w-full max-w-xs rounded-xl border border-line bg-card p-3 text-base focus:border-brand"
        />
      )}
      {op === "cancel" && p.turn !== "dispute_payer" && (
        <div className="flex w-full max-w-xs flex-col gap-2">
          <p className="text-center text-sm text-muted">{t("ما السبب؟ سيظهر ل{name}.", { name: p.otherName })}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                aria-pressed={reason === r}
                className={`h-10 rounded-full border px-3 text-sm ${
                  reason === r ? "border-brand bg-brand text-brand-ink" : "border-line bg-card"
                }`}
              >
                {t(r)}
              </button>
            ))}
          </div>
        </div>
      )}
      {p.passkey && (
        <PasskeyButton
          disabled={pending || (needsReason && reason.trim().length < 2)}
          label={submitLabel}
          onApproved={(passkey) => submit({ passkey })}
          onError={setError}
        />
      )}
      <p className="text-sm font-semibold">{p.passkey ? t("أو أدخل رقمك السري") : t("أدخل رقمك السري")}</p>
      <PinPad value={pin} onChange={setPin} disabled={pending} label="الرقم السري" />
      {error && (
        <p role="alert" className="w-full max-w-xs rounded-xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {error}
        </p>
      )}
      <div className="flex w-full max-w-xs flex-col gap-2">
        <button
          type="button"
          onClick={() => submit()}
          disabled={pending || pin.length < 4 || (needsReason && reason.trim().length < 2)}
          className={`h-14 rounded-2xl text-lg font-bold disabled:opacity-50 ${
            op === "reject" || op === "object" ? "bg-warn-ink text-white" : "bg-brand text-brand-ink"
          }`}
        >
          {pending ? t("يرجى الانتظار...") : submitLabel}
        </button>
        {p.turn === "receiver_confirm" && op === "confirm" && (
          <button
            type="button"
            onClick={() => choose("reject")}
            className="h-12 rounded-2xl border border-warn-ink/30 bg-warn-bg text-sm font-semibold text-warn-ink"
          >
            {t("المبلغ غير صحيح؟ رفض مع ذكر السبب")}
          </button>
        )}
        {p.turn === "payer_hand_over" && op === "confirm" && p.canCancel && (
          <button type="button" onClick={() => choose("cancel")} className="h-11 text-sm text-muted underline">
            {t("إلغاء الطلب")}
          </button>
        )}
        {op !== primary && (
          <button type="button" onClick={() => choose(primary)} className="h-11 text-sm text-muted">
            {t("رجوع")}
          </button>
        )}
      </div>
      <p className="max-w-xs text-center text-xs text-muted">
        {t("لن يطلب منك وصل رقمك السري أبداً، لا برسالة ولا باتصال.")}
      </p>
    </div>
  );
}
