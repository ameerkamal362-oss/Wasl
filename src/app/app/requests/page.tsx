import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listMyTx, myTurn } from "@/lib/tx";
import { TxRow } from "@/components/TxRow";
import { LiveRefresh } from "@/components/LiveRefresh";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("الطلبات") };
}

const TABS = [
  { key: "todo", label: "بانتظار إجرائك" },
  { key: "open", label: "مفتوحة" },
  { key: "all", label: "الكل" },
] as const;

export default async function RequestsPage({ searchParams }: PageProps<"/app/requests">) {
  const t = await getT();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "all";
  const user = await requireUser();
  const txs = await listMyTx();

  const lists = {
    todo: txs.filter((t) => myTurn(t, user.id)),
    open: txs.filter((t) => t.status === "pending" || t.status === "disputed"),
    all: txs,
  };
  const shown = lists[tab];

  return (
    <div className="flex flex-col gap-4">
      <LiveRefresh />
      <h1 className="text-2xl font-bold">{t("الطلبات والإيصالات")}</h1>
      <nav aria-label={t("تصفية")} className="flex gap-2">
        {TABS.map((tb) => (
          <Link
            key={tb.key}
            href={`/app/requests?tab=${tb.key}`}
            aria-current={tab === tb.key ? "page" : undefined}
            className={`flex h-10 items-center gap-1.5 rounded-full px-4 text-sm ${tab === tb.key ? "bg-brand font-semibold text-brand-ink" : "bg-surface text-muted"}`}
          >
            {t(tb.label)}
            <span className="opacity-75">{lists[tb.key].length}</span>
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">{t("لا توجد عناصر هنا.")}</p>
      ) : (
        <div className="flex flex-col">
          {shown.map((t) => (
            <TxRow key={t.id} tx={t} me={user.id} />
          ))}
        </div>
      )}
    </div>
  );
}
