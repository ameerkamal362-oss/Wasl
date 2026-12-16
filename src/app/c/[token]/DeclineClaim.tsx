"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DECLINE_LABEL, DECLINE_REASONS, type DeclineReason } from "@/lib/claim";
import { declineClaim } from "./actions";
import { useT } from "@/lib/i18n/client";

/** "Not me / something's wrong": tells the other side why, instead of silently leaving. */
export function DeclineClaim({ token, otherName }: { token: string; otherName: string }) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(reason: DeclineReason) {
    setError(null);
    start(async () => {
      const res = await declineClaim(token, reason);
      if (!res.ok) return setError(res.error ?? null);
      if ("vibrate" in navigator) navigator.vibrate?.(30);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-12 rounded-2xl border border-warn-ink/30 bg-warn-bg text-sm font-semibold text-warn-ink"
      >
        {t("ليست لي / يوجد خطأ")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-warn-ink/30 bg-warn-bg p-4" role="group" aria-label={t("ما الخطأ؟")}>
      <p className="text-center font-semibold text-warn-ink">{t("ما الخطأ؟ سيصل ردّك إلى {name} فوراً.", { name: otherName })}</p>
      <div className="grid grid-cols-2 gap-2">
        {DECLINE_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            disabled={pending}
            onClick={() => send(r)}
            className="h-12 rounded-xl border border-warn-ink/20 bg-card text-sm font-semibold disabled:opacity-50"
          >
            {t(DECLINE_LABEL[r])}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-center text-sm text-warn-ink">
          {t(error)}
        </p>
      )}
      <button type="button" onClick={() => setOpen(false)} className="h-10 text-sm text-muted">
        {t("رجوع")}
      </button>
    </div>
  );
}
