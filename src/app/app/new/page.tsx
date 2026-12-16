import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";
import { counterpart, listMyTx } from "@/lib/tx";
import { NewTxForm, type RecentPerson } from "./NewTxForm";
import { lookupByCode } from "./actions";
import { SaveGuest } from "@/components/SaveGuest";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("معاملة جديدة") };
}

export default async function NewTxPage({ searchParams }: PageProps<"/app/new">) {
  const [user, pin, t] = await Promise.all([requireUser(), getPinStatus(), getT()]);
  if (!pin.has_pin) redirect("/app/pin");
  if (user.isGuest) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-5">
        <h1 className="text-2xl font-bold">{t("معاملة جديدة")}</h1>
        <p className="rounded-2xl bg-surface p-4 leading-7">
          {t("يستطيع حساب الضيف تأكيد أو رفض المعاملات المرسلة إليه فقط. لإنشاء معاملات، أضف بريدك الإلكتروني ليصبح حسابك دائماً مع الاحتفاظ بإيصالاتك.")}
        </p>
        <SaveGuest />
      </div>
    );
  }

  // Recent people: one tap instead of typing an email.
  const txs = await listMyTx();
  const recent = new Map<string, RecentPerson>();
  for (const x of txs) {
    const o = counterpart(x, user.id);
    const confirmed = x.status === "confirmed";
    const cur = recent.get(o.id);
    if (cur) cur.dealt_before ||= confirmed;
    else if (recent.size < 8) recent.set(o.id, { ...o, dealt_before: confirmed });
  }

  // Arrived by scanning someone's QR with the phone camera.
  const { to } = await searchParams;
  const scanned = typeof to === "string" ? await lookupByCode(to) : null;

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <h1 className="text-2xl font-bold">{t("معاملة جديدة")}</h1>
      <NewTxForm
        recent={[...recent.values()]}
        initialPerson={scanned?.found ? scanned : null}
        initialError={scanned && !scanned.found ? scanned.error : null}
      />
    </div>
  );
}
