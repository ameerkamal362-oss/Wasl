import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { formatKD } from "@/lib/money";
import { fmtDateTime, receiptNo } from "@/lib/format";
import { LangToggle } from "@/components/LangToggle";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("التحقق من إيصال"), robots: { index: false, follow: false } };
}

type Verify = {
  found: true;
  receipt_seq: number;
  kind: "cash" | "loan" | "repayment";
  status: string;
  amount_fils: number;
  created_at: string;
  confirmed_at: string | null;
  payer_name: string;
  receiver_name: string;
  has_objection: boolean;
};

const KIND = { cash: "دفعة نقدية", loan: "سلفة", repayment: "سداد سلفة" };

export default async function VerifyPage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  const [t, lang] = await Promise.all([getT(), getLang()]);
  let v: Verify | null = null;
  if (/^[0-9a-f]{16}$/.test(code)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("verify_receipt", { p_code: code });
    v = (data as Verify | null) ?? null;
  }
  const ok = v?.status === "confirmed";

  return (
    <div className="flex min-h-full flex-1 flex-col items-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-md items-center justify-between">
        <Link href="/" aria-label={t("وصل")}>
          <Logo size={36} />
        </Link>
        <LangToggle />
      </div>
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border-2 border-line p-6 text-center">
        {!v ? (
          <>
            <p className="text-xl font-bold text-warn-ink">{t("✗ لم يُعثر على هذا الإيصال")}</p>
            <p className="text-sm text-muted">
              {t("الرابط غير صحيح أو ناقص. أي إيصال لا يظهر هنا ليس إيصالاً صادراً عن وصل، مهما بدا مقنعاً.")}
            </p>
          </>
        ) : (
          <>
            <p className={`text-xl font-bold ${ok ? "text-ok-ink" : "text-warn-ink"}`}>
              {t(ok ? "✓ إيصال صحيح أكّده الطرفان" : "⚠ هذه المعاملة غير مؤكدة")}
            </p>
            <p dir="ltr" className="text-sm text-muted">
              {receiptNo(v.receipt_seq, v.created_at)}
            </p>
            <p className="text-4xl font-bold" dir="ltr">
              {formatKD(v.amount_fils)} <small className="text-lg">{t("د.ك")}</small>
            </p>
            <p className="text-muted">
              {t(KIND[v.kind])} {t("من")} <b className="text-ink">{v.payer_name}</b> {t("إلى")}{" "}
              <b className="text-ink">{v.receiver_name}</b>
            </p>
            {v.confirmed_at && <p className="text-sm text-muted">{t("وقت التأكيد:")} {fmtDateTime(v.confirmed_at, lang)}</p>}
            {v.has_objection && (
              <p className="rounded-xl bg-warn-bg p-3 text-sm text-warn-ink">{t("يوجد اعتراض مسجّل على هذا الإيصال.")}</p>
            )}
          </>
        )}
      </div>
      <p className="max-w-md text-center text-xs text-muted">
        {t("تأكّد أنك على الرابط الرسمي لوصل. تعرض هذه الصفحة أقل قدر من المعلومات لحماية خصوصية الطرفين.")}{" "}
        {t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}
      </p>
    </div>
  );
}
