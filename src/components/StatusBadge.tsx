"use client";

import type { Tx } from "@/lib/tx";
import { useT } from "@/lib/i18n/client";

const STYLES = {
  waiting_payer: ["بانتظار التسليم", "bg-surface text-muted"],
  waiting_receiver: ["بانتظار الاستلام", "bg-surface text-brand"],
  confirmed: ["مؤكد من الطرفين", "bg-ok-bg text-ok-ink"],
  rejected: ["مرفوضة", "bg-warn-bg text-warn-ink"],
  disputed: ["متنازع عليها", "bg-dispute-bg text-dispute-ink"],
  cancelled: ["ملغية", "bg-surface text-muted"],
} as const;

export function statusKey(tx: Pick<Tx, "status" | "payer_confirmed_at">) {
  if (tx.status === "pending") return tx.payer_confirmed_at ? "waiting_receiver" : "waiting_payer";
  return tx.status;
}

export function StatusBadge({ tx }: { tx: Pick<Tx, "status" | "payer_confirmed_at"> }) {
  const t = useT();
  const [label, cls] = STYLES[statusKey(tx)];
  return (
    <span className={`inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold ${cls}`}>
      {t(label)}
    </span>
  );
}
