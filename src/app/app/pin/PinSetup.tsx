"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PinPad } from "@/components/PinPad";
import { savePin } from "./actions";
import { useT } from "@/lib/i18n/client";

export function PinSetup({ next: dest }: { next: string }) {
  const t = useT();
  const router = useRouter();
  const [stage, setStage] = useState<"enter" | "confirm">("enter");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const value = stage === "enter" ? first : second;
  const setValue = stage === "enter" ? setFirst : setSecond;

  function advance() {
    setError(null);
    if (stage === "enter") {
      if (first.length < 4) return setError("يجب أن يتكون الرقم من 4 أرقام على الأقل.");
      // Same rule as the server (private.is_weak_pin), checked now so nobody types it twice for nothing.
      if (/^(\d)\1+$/.test(first) || "0123456789".includes(first) || "9876543210".includes(first)) {
        setFirst("");
        return setError("الرقم سهل التخمين. تجنّب 1234 و0000 والأرقام المتسلسلة.");
      }
      setStage("confirm");
      return;
    }
    start(async () => {
      const res = await savePin(first, second);
      if (res.ok) {
        router.replace(dest);
        router.refresh();
      } else {
        setError(res.error ?? null);
        setFirst("");
        setSecond("");
        setStage("enter");
      }
    });
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <p className="text-center font-semibold">
        {stage === "enter" ? t("أدخل رقماً سرياً جديداً (من 4 إلى 6 أرقام)") : t("أعد إدخال الرقم نفسه للتأكيد")}
      </p>
      <PinPad
        key={stage}
        value={value}
        onChange={setValue}
        disabled={pending}
        label={stage === "enter" ? t("الرقم السري") : t("تأكيد الرقم السري")}
      />
      {error && (
        <p role="alert" className="w-full max-w-xs rounded-xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {t(error)}
        </p>
      )}
      <div className="flex w-full max-w-xs flex-col gap-2">
        <button
          type="button"
          onClick={advance}
          disabled={pending || value.length < 4}
          className="h-13 rounded-2xl bg-brand text-lg font-semibold text-brand-ink hover:opacity-90 disabled:opacity-50"
        >
          {pending ? t("يرجى الانتظار...") : stage === "enter" ? t("التالي") : t("حفظ الرقم السري")}
        </button>
        {stage === "confirm" && !pending && (
          <button
            type="button"
            onClick={() => {
              setSecond("");
              setStage("enter");
            }}
            className="h-11 text-sm text-muted"
          >
            {t("رجوع")}
          </button>
        )}
      </div>
    </div>
  );
}
