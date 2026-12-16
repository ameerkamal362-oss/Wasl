import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/origin";
import { amountWords, formatKD } from "@/lib/money";
import { Avatar } from "@/components/Avatar";
import { EmailOrGuest } from "@/components/GuestBadge";
import { DECLINE_LABEL, isDeclineReason } from "@/lib/claim";
import { firstName, fmtTime } from "@/lib/format";
import { ClaimLive } from "./ClaimLive";
import { cancelClaim, renewClaim } from "./actions";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("رمز المعاملة") };
}

type Claim = {
  id: string;
  token: string;
  kind: "cash" | "loan";
  creator_pays: boolean;
  amount_fils: number;
  reason: string;
  status: "open" | "claimed" | "cancelled";
  expires_at: string;
  transaction_id: string | null;
};

type Watch = {
  status?: string;
  decline_reason?: string | null;
  declined_at?: string | null;
  viewed_at?: string | null;
  viewer?: { id: string; full_name: string; email: string | null } | null;
};

export default async function ClaimQrPage({ params }: PageProps<"/app/q/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireUser();
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("claim_requests")
    .select("id, token, kind, creator_pays, amount_fils, reason, status, expires_at, transaction_id")
    .eq("id", id)
    .maybeSingle();
  const claim = data as Claim | null;
  if (!claim) notFound();
  if (claim.status === "claimed" && claim.transaction_id) redirect(`/app/tx/${claim.transaction_id}`);

  // Who is looking at the code, and whether they turned it down.
  const { data: w } = await supabase.rpc("claim_watch", { p_id: claim.id });
  const watch = (w ?? {}) as Watch;
  const declined = watch.status === "declined";
  const viewer = watch.viewer ?? null;

  const expired = claim.status === "open" && new Date(claim.expires_at) <= new Date();
  const live = claim.status === "open" && !expired;
  const url = `${await requestOrigin()}/c/${claim.token}`;
  const svg = live
    ? await QRCode.toString(url, {
        type: "svg",
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#1E1B4B", light: "#FFFFFF" },
      })
    : null;

  const what = t(
    claim.kind === "loan"
      ? claim.creator_pays
        ? "أنت تُسلِّف"
        : "أنت تستلف"
      : claim.creator_pays
        ? "أنت تدفع مبلغاً نقدياً"
        : "أنت تستلم مبلغاً نقدياً",
  );

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 text-center">
      <ClaimLive id={claim.id} expiresAt={claim.expires_at} live={live} />
      <p className="text-muted">{what}</p>
      <p className="text-4xl font-bold" dir="ltr">
        {formatKD(claim.amount_fils)} <small className="text-lg">{t("د.ك")}</small>
      </p>
      <p className="font-semibold text-brand">{amountWords(claim.amount_fils, lang)}</p>
      <p className="text-sm text-muted">{claim.reason}</p>

      {live && viewer && (
        <div className="wasl-fade flex w-full items-center gap-3 rounded-2xl border-2 border-brand bg-card p-3 text-start" role="status">
          <Avatar id={viewer.id} name={viewer.full_name} size={44} />
          <span className="flex min-w-0 flex-1 flex-col">
            <b>{t("فتح {name} الرمز ويراجع التفاصيل", { name: firstName(viewer.full_name) })}</b>
            <EmailOrGuest email={viewer.email} className="text-xs" />
          </span>
        </div>
      )}
      {live && viewer && (
        <p className="text-xs text-muted">{t("تأكّد أنه الشخص نفسه الذي أمامك.")}</p>
      )}

      {declined ? (
        <div className="flex w-full flex-col gap-3">
          <div className="wasl-fade flex flex-col items-center gap-2 rounded-3xl border-2 border-warn-ink/40 bg-warn-bg p-5 text-warn-ink" role="alert">
            {viewer && <Avatar id={viewer.id} name={viewer.full_name} size={48} />}
            <p className="text-lg font-bold">
              {t("{name} رفض الرمز", { name: viewer ? firstName(viewer.full_name) : t("الطرف الآخر") })}
            </p>
            <p>
              {t("السبب:")} «
              {t(watch.decline_reason && isDeclineReason(watch.decline_reason)
                ? DECLINE_LABEL[watch.decline_reason]
                : "لم يُذكر")}
              »{watch.declined_at ? ` · ${fmtTime(watch.declined_at, lang)}` : ""}
            </p>
            <p className="text-sm opacity-80">{t("لم تُسجَّل أي معاملة.")}</p>
          </div>
          <form action={renewClaim.bind(null, claim.id)}>
            <button type="submit" className="h-13 w-full rounded-2xl bg-brand font-semibold text-brand-ink hover:opacity-90">
              {t("إنشاء رمز جديد بالمبلغ نفسه")}
            </button>
          </form>
          <Link href="/app/new" className="flex h-12 items-center justify-center rounded-2xl border border-line font-semibold">
            {t("تعديل المبلغ أو السبب")}
          </Link>
        </div>
      ) : live && svg ? (
        <>
          <div
            role="img"
            aria-label={t("رمز QR للمعاملة")}
            className="w-72 max-w-full rounded-3xl border-2 border-brand bg-white p-4 [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="rounded-2xl bg-surface p-4 text-sm leading-7">
            {t("اطلب من الطرف الآخر مسحه بكاميرا هاتفه. عند فتحه سيظهر اسمه هنا، وإذا رفضه سيظهر السبب.")}
          </p>
          <form action={cancelClaim.bind(null, claim.id)}>
            <button type="submit" className="h-11 text-sm text-muted underline">
              {t("إلغاء الرمز")}
            </button>
          </form>
        </>
      ) : (
        <div className="flex w-full flex-col gap-3">
          <p className="rounded-2xl bg-warn-bg p-4 text-sm text-warn-ink">
            {t(expired ? "انتهت صلاحية الرمز (3 دقائق)." : "تم إلغاء الرمز.")} {t("لم يعد صالحاً للاستخدام.")}
          </p>
          <form action={renewClaim.bind(null, claim.id)}>
            <button
              type="submit"
              className="h-13 w-full rounded-2xl bg-brand font-semibold text-brand-ink hover:opacity-90"
            >
              {t("إنشاء رمز جديد بالمبلغ نفسه")}
            </button>
          </form>
          <Link href="/app" className="h-11 text-sm text-muted">
            {t("العودة إلى الرئيسية")}
          </Link>
        </div>
      )}
    </div>
  );
}
