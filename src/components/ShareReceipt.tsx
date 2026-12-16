"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Share or copy the public verify link of a confirmed receipt. */
export function ShareReceipt({ code, number }: { code: string; number: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/r/${code}`;
    const text = t("إيصال مؤكد رقم {number}. للتحقق منه:", { number });
    if (navigator.share) {
      try {
        await navigator.share({ title: t("وصل"), text, url });
        return;
      } catch {
        // cancelled: fall through to copy
      }
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={share}
      className="h-13 rounded-2xl bg-brand font-semibold text-brand-ink hover:opacity-90"
    >
      {copied ? t("تم نسخ الرابط ✓") : t("مشاركة رابط التحقق")}
    </button>
  );
}
