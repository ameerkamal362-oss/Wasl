import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { balances, counterpart, listMyTx, type Person } from "@/lib/tx";
import { formatKD } from "@/lib/money";
import { fmtShort } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("الأشخاص") };
}

export default async function PeoplePage() {
  const t = await getT();
  const lang = await getLang();
  const user = await requireUser();
  const txs = await listMyTx();
  const { perPerson } = balances(txs, user.id);

  const people = new Map<string, { p: Person; count: number; last: string }>();
  for (const t of txs) {
    if (t.status !== "confirmed") continue;
    const o = counterpart(t, user.id);
    const cur = people.get(o.id);
    if (cur) cur.count += 1;
    else people.set(o.id, { p: o, count: 1, last: t.created_at });
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t("الأشخاص")}</h1>
      {people.size === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center text-sm text-muted">
          {t("سيظهر هنا الأشخاص الذين تؤكد معهم إيصالات، مع الرصيد بينكم.")}
        </p>
      ) : (
        <ul className="flex flex-col">
          {[...people.values()].map(({ p, count, last }) => {
            const bal = perPerson.get(p.id) ?? 0;
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-2xl px-2 py-3">
                <Avatar id={p.id} name={p.full_name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{p.full_name}</span>
                  <span className="truncate text-sm text-muted">
                    {count === 1 ? t("إيصال واحد") : t("{n} إيصالات", { n: count })} · {t("آخرها {date}", { date: fmtShort(last, lang) })}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <span dir="ltr" className={`font-bold ${bal > 0 ? "text-plus" : bal < 0 ? "text-minus" : "text-muted"}`}>
                    {bal > 0 ? "+" : ""}
                    {formatKD(bal)}
                  </span>
                  <span className="text-xs text-muted">{bal > 0 ? t("لك") : bal < 0 ? t("عليك") : t("لا رصيد")}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
