import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { Avatar } from "@/components/Avatar";
import { GoogleButton, googleEnabled } from "@/components/GoogleButton";
import { amountWords, formatKD } from "@/lib/money";
import { firstName, fmtDate, fmtDay } from "@/lib/format";
import { getTrustStats } from "@/lib/tx";
import { TrustLine } from "@/components/TrustLine";
import { ClaimButton } from "./ClaimButton";
import { DeclineClaim } from "./DeclineClaim";
import { GuestStart } from "./GuestStart";

export const metadata: Metadata = {
  title: "معاملة عبر وصل",
  robots: { index: false, follow: false },
};

type Preview = {
  found: boolean;
  creator_first_name?: string;
  creator_pays?: boolean;
  kind?: "cash" | "loan";
  usable?: boolean;
};

type Details = {
  found: boolean;
  kind: "cash" | "loan";
  creator_pays: boolean;
  amount_fils: number;
  reason: string;
  due_date: string | null;
  status: "open" | "claimed" | "cancelled" | "expired" | "declined";
  declined_by_me: boolean | null;
  is_creator: boolean;
  claimed_by_me: boolean | null;
  transaction_id: string | null;
  creator: { id: string; full_name: string; email: string; member_since: string };
  dealt_before: boolean;
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center gap-6 px-4 py-8">
      <Link href="/" aria-label="وصل">
        <Logo size={34} />
      </Link>
      <div className="flex w-full max-w-md flex-col gap-4">{children}</div>
      <p className="max-w-md text-center text-xs text-muted">وصل سجلّ بين طرفين، وليس عقداً قانونياً.</p>
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <Shell>
      <p className="rounded-3xl bg-warn-bg p-6 text-center text-warn-ink">{text}</p>
      <Link href="/app" className="text-center text-sm text-muted underline">
        فتح وصل
      </Link>
    </Shell>
  );
}

export default async function ClaimPage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f]{32}$/.test(token)) return <Problem text="هذا الرمز غير صحيح." />;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const signedIn = Boolean(claims?.claims?.sub);
  const next = `/c/${token}`;

  if (!signedIn) {
    const { data } = await supabase.rpc("claim_preview", { p_token: token });
    const p = (data as Preview) ?? { found: false };
    if (!p.found) return <Problem text="هذا الرمز غير موجود." />;
    if (!p.usable) return <Problem text="انتهت صلاحية هذا الرمز أو أُلغي. اطلب رمزاً جديداً." />;
    const name = p.creator_first_name;
    const line =
      p.kind === "loan"
        ? p.creator_pays
          ? `${name} يريد إقراضك مبلغاً`
          : `${name} يريد اقتراض مبلغ منك`
        : p.creator_pays
          ? `${name} يريد تسليمك مبلغاً نقدياً`
          : `${name} يريد استلام مبلغ نقدي منك`;
    return (
      <Shell>
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-6 text-center">
          <p className="text-xl font-bold">{line}</p>
          <p className="text-sm text-muted">تابع لعرض المبلغ والتأكيد. تظهر التفاصيل بعد الدخول فقط.</p>
        </div>
        <GuestStart next={next} />
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-line" />
          أو لديك حساب؟
          <span className="h-px flex-1 bg-line" />
        </div>
        {googleEnabled && <GoogleButton next={next} />}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="flex h-12 items-center justify-center rounded-2xl border-2 border-brand font-semibold text-brand"
        >
          الدخول بالبريد الإلكتروني
        </Link>
        <Link
          href={`/signup?next=${encodeURIComponent(next)}`}
          className="flex h-12 items-center justify-center rounded-2xl border border-line font-semibold"
        >
          إنشاء حساب بالبريد الإلكتروني
        </Link>
      </Shell>
    );
  }

  const { data } = await supabase.rpc("claim_details", { p_token: token });
  const d = data as Details | null;
  if (!d?.found) return <Problem text="هذا الرمز غير موجود." />;
  if (d.transaction_id) redirect(`/app/tx/${d.transaction_id}`);
  if (d.is_creator) redirect("/app");
  if (d.status === "declined" && d.declined_by_me) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-6 text-center">
          <p className="text-xl font-bold">تم الرفض</p>
          <p className="text-muted">
            وصل رفضك إلى {firstName(d.creator.full_name)}، ولم تُسجَّل أي معاملة.
          </p>
        </div>
        <Link href="/app" className="flex h-12 items-center justify-center rounded-2xl border border-line font-semibold">
          فتح وصل
        </Link>
      </Shell>
    );
  }
  if (d.status === "declined") return <Problem text="تم إلغاء هذا الرمز. اطلب رمزاً جديداً." />;
  if (d.status === "claimed") return <Problem text="مسح شخص آخر هذا الرمز. اطلب رمزاً جديداً." />;
  if (d.status === "cancelled") return <Problem text="تم إلغاء هذا الرمز. اطلب رمزاً جديداً." />;
  if (d.status === "expired") return <Problem text="انتهت صلاحية الرمز (3 دقائق). اطلب رمزاً جديداً." />;

  const name = firstName(d.creator.full_name);
  const stats = await getTrustStats(d.creator.id);
  const iReceive = d.creator_pays;
  const headline =
    d.kind === "loan"
      ? iReceive
        ? `${name} يُقرضك`
        : `أنت تُقرض ${name}`
      : iReceive
        ? `${name} يسلّمك مبلغاً نقدياً`
        : `أنت تدفع لـ${name} مبلغاً نقدياً`;

  return (
    <Shell>
      <div className="flex flex-col items-center gap-1 rounded-3xl border-2 border-brand p-5 text-center">
        <Avatar id={d.creator.id} name={d.creator.full_name} size={56} />
        <p className="mt-2 text-muted">{headline}</p>
        <p className="text-5xl leading-tight font-bold" dir="ltr">
          {formatKD(d.amount_fils)} <small className="text-xl">د.ك</small>
        </p>
        <p className="font-semibold text-brand">{amountWords(d.amount_fils)}</p>
        <p className="text-sm text-muted">
          {d.kind === "loan" ? "سلفة" : "دفعة نقدية"} · {d.reason}
          {d.due_date ? ` · السداد ${fmtDay(d.due_date)}` : ""}
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 text-sm">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{d.creator.full_name}</span>
          <span dir="ltr" className="truncate text-start text-muted">
            {d.creator.email}
          </span>
        </span>
        <span className="text-xs text-muted">عضو منذ {fmtDate(d.creator.member_since)}</span>
      </div>

      <TrustLine stats={stats} name={name} />

      {!d.dealt_before && (
        <p className="rounded-2xl bg-warn-bg p-3 text-sm text-warn-ink">
          هذه أول معاملة بينكما. تأكّد أن الاسم والبريد الإلكتروني للشخص الذي أمامك.
        </p>
      )}

      <p className="rounded-2xl bg-surface p-3 text-sm leading-7">
        {iReceive
          ? `بعد المتابعة، يؤكد ${name} التسليم عند إعطائك المبلغ، ثم تعدّه وتختار «استلمت» أو «رفض».`
          : `بعد المتابعة، تؤكد أنت التسليم عند إعطائه المبلغ، ثم يؤكد ${name} الاستلام.`}
      </p>

      <ClaimButton token={token} label={iReceive ? "متابعة: أنا المستلم" : "متابعة: أنا الدافع"} />
      <DeclineClaim token={token} otherName={name} />
    </Shell>
  );
}
