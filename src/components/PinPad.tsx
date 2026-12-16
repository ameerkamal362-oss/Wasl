"use client";

import { useT } from "@/lib/i18n/client";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"] as const;

/** Numeric keypad with dots. Physical keyboard digits and Backspace work too. */
export function PinPad({
  value,
  onChange,
  length = 6,
  disabled,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  disabled?: boolean;
  label: string;
}) {
  const t = useT();
  function press(k: string) {
    if (disabled) return;
    if (k === "del") onChange(value.slice(0, -1));
    else if (k && value.length < length) onChange(value + k);
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div
        role="status"
        aria-label={t("{label}: تم إدخال {n} من {total}", { label: t(label), n: value.length, total: length })}
        className="flex gap-3"
        dir="ltr"
      >
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-brand ${i < value.length ? "bg-brand" : ""}`}
          />
        ))}
      </div>
      <input
        aria-label={t(label)}
        inputMode="numeric"
        autoComplete="off"
        maxLength={length}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        className="sr-only"
        autoFocus
      />
      <div className="grid w-full max-w-xs grid-cols-3 gap-2.5" dir="ltr">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => press(k)}
              aria-label={k === "del" ? t("مسح") : k}
              className="h-15 rounded-2xl bg-surface text-2xl font-medium text-ink hover:bg-line active:scale-95 disabled:opacity-50"
            >
              {k === "del" ? "⌫" : k}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
