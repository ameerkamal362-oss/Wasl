"use client";

import Link from "next/link";
import { useLang, useT } from "@/lib/i18n/client";
import { Avatar } from "@/components/Avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { formatKD } from "@/lib/money";
import { firstName, fmtShort } from "@/lib/format";
import type { Person, Tx } from "@/lib/tx";

// Local copy: lib/tx is server-only and this is a client component.
const counterpart = (tx: Tx, me: string): Person => (tx.payer_id === me ? tx.receiver : tx.payer);

export const KIND_LABEL = { cash: "دفعة نقدية", loan: "سلفة", repayment: "سداد سلفة" } as const;

/** One transaction in a list, from my point of view (+ I received, - I paid). */
export function TxRow({ tx, me }: { tx: Tx; me: string }) {
  const t = useT();
  const lang = useLang();
  const other = counterpart(tx, me);
  const iPay = tx.payer_id === me;
  const verb =
    tx.kind === "loan" ? (iPay ? "سلفة إلى" : "سلفة من") : tx.kind === "repayment" ? (iPay ? "سداد إلى" : "سداد من") : iPay ? "دفعة إلى" : "دفعة من";
  return (
    <Link
      href={`/app/tx/${tx.id}`}
      className="flex items-center gap-3 rounded-2xl px-2 py-3 hover:bg-surface"
    >
      <Avatar id={other.id} name={other.full_name} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-semibold">
          {t(verb)} <bdi>{firstName(other.full_name)}</bdi>
        </span>
        <span className="truncate text-sm text-muted">
          {t(KIND_LABEL[tx.kind])} · <bdi>{tx.reason}</bdi> · {fmtShort(tx.created_at, lang)}
        </span>
      </span>
      <span className="flex flex-col items-end gap-1">
        <span
          dir="ltr"
          className={`font-bold ${tx.status === "confirmed" ? (iPay ? "text-minus" : "text-plus") : "text-ink"}`}
        >
          {iPay ? "-" : "+"}
          {formatKD(tx.amount_fils)}
        </span>
        <StatusBadge tx={tx} />
      </span>
    </Link>
  );
}
