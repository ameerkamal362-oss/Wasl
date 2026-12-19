import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { Avatar } from "@/components/Avatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";
import { EmailOrGuest } from "@/components/GuestBadge";
import { GuestSignOut, SaveGuest, SetPassword } from "@/components/SaveGuest";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { passkeysEnabled } from "@/lib/passkey";
import { PasskeySettings, type PasskeyRow } from "@/components/PasskeySettings";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("حسابي") };
}

export default async function AccountPage() {
  const t = await getT();
  const user = await requireUser();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const showPasskeys = !user.isGuest && passkeysEnabled();
  const { data: keys } = showPasskeys
    ? await supabase.from("passkeys").select("id, device_name, created_at, last_used_at").order("created_at")
    : { data: null };
  const needsPassword = !user.isGuest && auth.user?.user_metadata?.needs_password === true;
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <h1 className="text-2xl font-bold">{t("حسابي")}</h1>
      <div className="flex items-center gap-4 rounded-3xl bg-surface p-5">
        <Avatar id={user.id} name={user.fullName} size={56} />
        <span className="flex min-w-0 flex-col">
          <span className="text-lg font-bold">{user.fullName}</span>
          <EmailOrGuest email={user.email} className="text-sm" />
        </span>
      </div>
      {user.isGuest && <SaveGuest />}
      {needsPassword && <SetPassword />}
      {!user.isGuest && (
      <Link
        href="/app/me"
        className="flex h-14 items-center justify-between rounded-2xl border border-line px-4 hover:bg-surface"
      >
        <span className="font-semibold">{t("رمزي الشخصي (QR)")}</span>
        <span className="text-sm text-muted">{t("يمسحه الآخرون بدلاً من كتابة بريدك الإلكتروني")}</span>
      </Link>
      )}
      {showPasskeys && <PasskeySettings keys={(keys ?? []) as PasskeyRow[]} />}
      <div className="flex items-center justify-between rounded-2xl border border-line p-4">
        <span>{t("الوضع الداكن")}</span>
        <ThemeToggle />
      </div>
      <div className="flex items-center justify-between rounded-2xl border border-line p-4">
        <span>{t("اللغة")}</span>
        <LangToggle withLabel />
      </div>
      <div className="rounded-2xl border border-line p-4 text-sm leading-7 text-muted">
        <b className="text-ink">{t("رقمك السري مفعّل.")}</b> {t("لا تشاركه مع أحد، ولن يطلبه منك وصل أبداً، لا برسالة ولا باتصال. بعد 5 محاولات خاطئة يتوقف التأكيد مؤقتاً لمدة 15 دقيقة.")}
      </div>
      {user.isGuest ? (
        <GuestSignOut action={signOut} />
      ) : (
        <form action={signOut}>
          <button
            type="submit"
            className="h-12 w-full rounded-2xl border border-line font-semibold text-warn-ink hover:bg-warn-bg"
          >
            {t("تسجيل الخروج")}
          </button>
        </form>
      )}
      <p className="text-center text-xs text-muted">{t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}</p>
    </div>
  );
}
