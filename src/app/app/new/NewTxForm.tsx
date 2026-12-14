"use client";

import { useActionState, useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { QrScanner } from "@/components/QrScanner";
import { amountWords, parseKD } from "@/lib/money";
import { createTx, lookupByCode, lookupPerson, type PersonResult } from "./actions";

type Kind = "cash" | "loan";
type Found = Pick<Extract<PersonResult, { found: true }>, "id" | "full_name" | "email" | "dealt_before">;
export type RecentPerson = Found;


function Segmented<T extends string>({
  name,
  value,
  onChange,
  options,
  label,
}: {
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { v: T; l: string }[];
  label: string;
}) {
  return (
    <fieldset className="grid grid-cols-2 rounded-2xl bg-surface p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.v}
          className={`flex h-11 cursor-pointer items-center justify-center rounded-xl text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand ${value === o.v ? "bg-card font-semibold text-brand shadow-sm" : "text-muted"}`}
        >
          <input
            type="radio"
            name={name}
            value={o.v}
            checked={value === o.v}
            onChange={() => onChange(o.v)}
            className="sr-only"
          />
          {o.l}
        </label>
      ))}
    </fieldset>
  );
}

const input =
  "h-12 w-full rounded-xl border border-line bg-card px-4 text-base text-ink placeholder:text-muted/70 focus:border-brand";

export function NewTxForm({
  recent,
  initialPerson,
  initialError,
}: {
  recent: RecentPerson[];
  initialPerson: Found | null;
  initialError: string | null;
}) {
  const [kind, setKind] = useState<Kind>("cash");
  const [direction, setDirection] = useState<"pay" | "receive">("pay");
  const [email, setEmail] = useState("");
  const [person, setPerson] = useState<Found | null>(initialPerson);
  const [lookupError, setLookupError] = useState<string | null>(initialError);
  const [scanning, setScanning] = useState(false);
  const [showEmail, setShowEmail] = useState(recent.length === 0);
  const [looking, startLookup] = useTransition();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [state, action, submitting] = useActionState(createTx, undefined);

  const fils = parseKD(amount);
  const summary =
    kind === "cash"
      ? direction === "pay"
        ? "إنت بتدفع كاش"
        : "إنت بتستلم كاش"
      : direction === "pay"
        ? "إنت بتسلّف"
        : "إنت بتستلف";
  const other = person?.full_name.split(" ")[0] ?? "الطرف الثاني";

  const onCode = useCallback((code: string) => {
    setScanning(false);
    setLookupError(null);
    startLookup(async () => {
      const res = await lookupByCode(code);
      if (res.found) setPerson(res);
      else setLookupError(res.error);
    });
  }, []);

  function find() {
    setLookupError(null);
    startLookup(async () => {
      const res = await lookupPerson(email);
      if (res.found) setPerson(res);
      else {
        setPerson(null);
        setLookupError(res.error);
      }
    });
  }

  const dirOptions =
    kind === "cash"
      ? [
          { v: "pay" as const, l: "أنا بدفع" },
          { v: "receive" as const, l: "أنا بستلم" },
        ]
      : [
          { v: "pay" as const, l: "أنا بسلّف" },
          { v: "receive" as const, l: "أنا بستلف" },
        ];

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <Segmented
        name="kind"
        label="نوع المعاملة"
        value={kind}
        onChange={setKind}
        options={[
          { v: "cash", l: "دفعة كاش" },
          { v: "loan", l: "سلفة" },
        ]}
      />
      <Segmented name="direction" label="الاتجاه" value={direction} onChange={setDirection} options={dirOptions} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="amount" className="text-sm text-muted">
          المبلغ (د.ك)
        </label>
        <input
          id="amount"
          name="amount"
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          placeholder="0.000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onBlur={() => fils && setAmount((fils / 1000).toFixed(3))}
          className={`${input} h-16 text-center text-3xl font-bold`}
        />
        <p className="min-h-5 text-center text-sm font-semibold text-brand" aria-live="polite">
          {fils ? amountWords(fils) : amount ? "مبلغ مش صحيح" : ""}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="reason" className="text-sm text-muted">
          السبب
        </label>
        <input
          id="reason"
          name="reason"
          maxLength={120}
          placeholder={kind === "cash" ? "شو سبب الدفعة؟" : "شو سبب السلفة؟"}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={input}
        />
        <p className="text-end text-xs text-muted" aria-live="off">{reason.length}/120</p>
      </div>

      {kind === "loan" && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="due" className="text-sm text-muted">
            موعد السداد (اختياري)
          </label>
          <input id="due" name="due_date" type="date" className={input} />
        </div>
      )}

      <section aria-label="الطرف الثاني" className="flex flex-col gap-3">
        {fils && reason.trim().length >= 2 ? (
          <div className="wasl-fade flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3" aria-live="polite">
            <span className="flex min-w-0 flex-col">
              <span className="text-xs text-muted">{summary}</span>
              <span className="truncate text-sm">{reason.trim()}</span>
            </span>
            <b className="shrink-0 text-xl" dir="ltr">
              {(fils / 1000).toFixed(3)} <small className="text-xs">د.ك</small>
            </b>
          </div>
        ) : (
          <p className="text-center text-sm text-muted" aria-live="polite">
            {!fils ? "اكتب المبلغ" : "اكتب السبب"} عشان تطلع الـ QR
          </p>
        )}
        <button
          type="submit"
          name="mode"
          value="qr"
          disabled={submitting || !fils || reason.trim().length < 2}
          className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-brand text-lg font-bold text-brand-ink hover:opacity-90 disabled:opacity-50"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          {submitting ? "لحظة..." : "اعرض QR للطرف الثاني"}
        </button>
        <p className="text-center text-xs text-muted">
          بيصوّره بكاميرا موبايله، بيدخل، وبتطلعله المعاملة جاهزة. الكود لمرة وحدة وبيخلص بعد 3 دقايق.
        </p>
        <details className="rounded-2xl border border-line p-3" open={Boolean(initialPerson) || undefined}>
          <summary className="cursor-pointer text-sm font-semibold">أو اختار الشخص بنفسك</summary>
          <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <p className="text-sm text-muted">
          {direction === "pay" ? "لمين؟" : "من مين؟"}
        </p>
        {person ? (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-brand bg-surface p-3">
            <div className="flex items-center gap-3">
              <Avatar id={person.id} name={person.full_name} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{person.full_name}</span>
                <span dir="ltr" className="truncate text-start text-sm text-muted">
                  {person.email}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setPerson(null)}
                className="h-10 rounded-xl px-3 text-sm text-muted hover:bg-card"
              >
                تغيير
              </button>
            </div>
            {!person.dealt_before && (
              <p className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
                أول معاملة بينكم. تأكد من الإيميل إنه فعلاً {other} قبل ما تسلّم أي فلوس.
              </p>
            )}
            <input type="hidden" name="counterparty" value={person.id} />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {recent.length > 0 && (
              <div className="flex gap-3 overflow-x-auto pb-1" role="list" aria-label="أشخاص تعاملت معهم">
                {recent.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    role="listitem"
                    onClick={() => {
                      setLookupError(null);
                      setPerson(r);
                    }}
                    className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl py-1 hover:bg-surface"
                  >
                    <Avatar id={r.id} name={r.full_name} size={48} />
                    <span className="w-full truncate text-center text-xs">{r.full_name.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScanning(true)}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-brand-ink"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                امسح كود
              </button>
              <Link
                href="/app/me"
                className="flex h-12 items-center justify-center rounded-xl border border-line font-semibold"
              >
                اعرض كودي
              </Link>
            </div>
            {showEmail ? (
              <div className="flex gap-2">
                <input
                  id="email"
                  type="email"
                  dir="ltr"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      find();
                    }
                  }}
                  className={`${input} text-start`}
                />
                <button
                  type="button"
                  onClick={find}
                  disabled={looking || !email}
                  className="h-12 shrink-0 rounded-xl bg-ink px-5 font-semibold text-bg disabled:opacity-50"
                >
                  {looking ? "..." : "بحث"}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setShowEmail(true)} className="h-9 text-sm text-muted underline">
                أو ابحث بالإيميل
              </button>
            )}
            {scanning && <QrScanner onCode={onCode} onClose={() => setScanning(false)} />}
          </div>
        )}
        {lookupError && (
          <p role="alert" className="text-sm text-warn-ink">
            {lookupError}
          </p>
        )}
      </div>

            {person && (
              <button
                type="submit"
                name="mode"
                value="direct"
                disabled={submitting || !fils || reason.trim().length < 2}
                className="h-13 rounded-2xl border-2 border-brand font-bold text-brand disabled:opacity-50"
              >
                {submitting ? "لحظة..." : `اطلب التأكيد من ${other}`}
              </button>
            )}
          </div>
        </details>
      </section>

      <p className="rounded-2xl bg-surface p-4 text-sm leading-7">
        {kind === "cash"
          ? direction === "pay"
            ? `سلّموا الكاش وإنتو مع بعض. إنت بتكبس «سلّمت»، و${other} بيكبس «استلمت» والفلوس بإيده. ما تترك الفلوس إلا لما يطلع على موبايلك "${other} أكّد الاستلام".`
            : `سلّموا الكاش وإنتو مع بعض. ${other} بيكبس «سلّمت» أول، وإنت بتكبس «استلمت» بس والفلوس بإيدك ومعدودة.`
          : "السلفة بتتأكد بنفس الطريقة: اللي بيسلّف بيكبس «سلّمت»، واللي بيستلف بيكبس «استلمت». وكل دفعة سداد بعدين بتتأكد من الطرفين."}
      </p>

      {state?.error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {state.error}
        </p>
      )}

    </form>
  );
}
