"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { amountWords, formatKD, parseKD } from "@/lib/money";
import { createRepayment } from "./actions";

type Props = { loanId: string; open: number; otherName: string; iLent: boolean };

/** Pick how much is being paid back: all, half, or another amount. */
export function RepayForm({ loanId, open, otherName, iLent }: Props) {
  const router = useRouter();
  const half = Math.round(open / 2);
  const [show, setShow] = useState(false);
  const [choice, setChoice] = useState<"all" | "half" | "other">("all");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const amount = choice === "all" ? open : choice === "half" ? half : parseKD(text);
  const tooMuch = amount !== null && amount > open;
  const valid = amount !== null && amount > 0 && !tooMuch;

  if (!show) {
    return (
      <button
        type="button"
        onClick={() => setShow(true)}
        className="h-14 rounded-2xl bg-brand text-lg font-bold text-brand-ink hover:opacity-90"
      >
        سجّل دفعة سداد
      </button>
    );
  }

  function submit() {
    if (!valid || amount === null) return;
    setError(null);
    start(async () => {
      const res = await createRepayment(loanId, amount);
      if (!res.ok || !res.id) {
        setError(res.error ?? null);
        return;
      }
      router.push(`/app/tx/${res.id}`);
    });
  }

  const chip = (key: typeof choice, label: string) => (
    <button
      type="button"
      onClick={() => setChoice(key)}
      aria-pressed={choice === key}
      className={`h-11 rounded-full border px-4 text-sm font-semibold ${
        choice === key ? "border-brand bg-brand text-brand-ink" : "border-line bg-card"
      }`}
    >
      {label}
    </button>
  );

  return (
    <section aria-label="دفعة سداد" className="flex flex-col gap-3 rounded-3xl border border-line p-4">
      <p className="font-semibold">{iLent ? `قديش رجّعلك ${otherName}؟` : `قديش بترجّع لـ ${otherName}؟`}</p>
      <div className="flex flex-wrap gap-2">
        {chip("all", `كل الباقي · ${formatKD(open)}`)}
        {open > 1 && chip("half", `النص · ${formatKD(half)}`)}
        {chip("other", "مبلغ ثاني")}
      </div>
      {choice === "other" && (
        <input
          inputMode="decimal"
          dir="ltr"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            const f = parseKD(text);
            if (f !== null) setText(formatKD(f));
          }}
          placeholder="0.000"
          aria-label="المبلغ بالدينار"
          className="h-16 rounded-2xl border-2 border-brand bg-card text-center text-3xl font-bold"
        />
      )}
      {amount !== null && amount > 0 && (
        <p className="text-center text-sm font-semibold text-brand">{amountWords(amount)}</p>
      )}
      {tooMuch && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-center text-sm text-warn-ink">
          المبلغ أكبر من الباقي ({formatKD(open)} د.ك).
        </p>
      )}
      {valid && (
        <p className="rounded-2xl bg-surface p-3 text-sm leading-7">
          {iLent ? `${otherName} بيرجّعلك` : `إنت بترجّع لـ ${otherName}`} <b dir="ltr">{formatKD(amount!)}</b> د.ك
          <br />
          الباقي بعدها: <b dir="ltr">{formatKD(open - amount!)}</b> د.ك
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-center text-sm text-warn-ink">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={!valid || pending}
        className="h-14 rounded-2xl bg-brand text-lg font-bold text-brand-ink disabled:opacity-50"
      >
        {pending ? "لحظة..." : iLent ? `ابعت الطلب لـ ${otherName}` : "كمّل للتسليم"}
      </button>
      <p className="text-center text-xs text-muted">
        {iLent
          ? `بيوصل لتلفون ${otherName} فوراً، بدون QR. هو بيكبس «سلّمت» وإنت «استلمت»، كل واحد برقمه السري.`
          : `بيوصل لتلفون ${otherName} فوراً، بدون QR. إنت بتكبس «سلّمت» وهو «استلمت»، كل واحد برقمه السري.`}
      </p>
      <button type="button" onClick={() => setShow(false)} className="h-10 text-sm text-muted">
        رجوع
      </button>
    </section>
  );
}
