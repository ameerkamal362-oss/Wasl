import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { formatKD } from "@/lib/money";
import { fmtDateTime, receiptNo } from "@/lib/format";

export const metadata: Metadata = {
  title: "التحقق من وصل",
  robots: { index: false, follow: false },
};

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

const KIND = { cash: "دفعة كاش", loan: "سلفة", repayment: "سداد سلفة" };

export default async function VerifyPage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  let v: Verify | null = null;
  if (/^[0-9a-f]{16}$/.test(code)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("verify_receipt", { p_code: code });
    v = (data as Verify | null) ?? null;
  }
  const ok = v?.status === "confirmed";

  return (
    <div className="flex min-h-full flex-1 flex-col items-center gap-6 px-4 py-10">
      <Link href="/" aria-label="وصل">
        <Logo size={36} />
      </Link>
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl border-2 border-line p-6 text-center">
        {!v ? (
          <>
            <p className="text-xl font-bold text-warn-ink">✗ ما لقينا هالوصل</p>
            <p className="text-sm text-muted">
              الرابط غلط أو ناقص. أي وصل مش موجود هون، مش وصل حقيقي من وصل، حتى لو شكله مقنع.
            </p>
          </>
        ) : (
          <>
            <p className={`text-xl font-bold ${ok ? "text-ok-ink" : "text-warn-ink"}`}>
              {ok ? "✓ وصل حقيقي، أكّده الطرفين" : "⚠ هالمعاملة مش مؤكدة"}
            </p>
            <p dir="ltr" className="text-sm text-muted">
              {receiptNo(v.receipt_seq, v.created_at)}
            </p>
            <p className="text-4xl font-bold" dir="ltr">
              {formatKD(v.amount_fils)} <small className="text-lg">د.ك</small>
            </p>
            <p className="text-muted">
              {KIND[v.kind]} من <b className="text-ink">{v.payer_name}</b> إلى{" "}
              <b className="text-ink">{v.receiver_name}</b>
            </p>
            {v.confirmed_at && <p className="text-sm text-muted">تأكد: {fmtDateTime(v.confirmed_at)}</p>}
            {v.has_objection && (
              <p className="rounded-xl bg-warn-bg p-3 text-sm text-warn-ink">في اعتراض مسجّل على هالوصل.</p>
            )}
          </>
        )}
      </div>
      <p className="max-w-md text-center text-xs text-muted">
        تأكد إنك على الرابط الرسمي لوصل. هالصفحة بتعرض أقل معلومات ممكنة لحماية خصوصية الطرفين. وصل
        سجل بين طرفين، مش عقد قانوني.
      </p>
    </div>
  );
}
