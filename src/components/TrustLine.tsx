"use client";

import type { TrustStats } from "@/lib/tx";
import { useT } from "@/lib/i18n/client";

/** A person's track record in one line: confirmed receipts and objections. */
export function TrustLine({ stats, name }: { stats: TrustStats | null; name: string }) {
  const t = useT();
  if (!stats) return null;
  const { confirmed, objections } = stats;
  const receipts =
    confirmed === 0
      ? t("لا توجد إيصالات مؤكدة بعد")
      : confirmed === 1
        ? t("إيصال مؤكد واحد")
        : t("{n} إيصالات مؤكدة", { n: confirmed });
  const objText =
    objections === 0
      ? t("لا اعتراضات")
      : objections === 1
        ? t("اعتراض واحد بعد التأكيد")
        : t("{n} اعتراضات بعد التأكيد", { n: objections });
  const warn = objections >= 2;
  return (
    <p
      className={`rounded-xl px-3 py-2 text-center text-sm ${
        warn ? "bg-warn-bg text-warn-ink" : "bg-brand/5 text-muted"
      }`}
    >
      {t("سجل {name} في وصل:", { name })} {receipts} · {objText}
      {warn && <span className="block text-xs">{t("ننصح بعدّ المبلغ أمام الطرفين قبل المتابعة.")}</span>}
    </p>
  );
}
