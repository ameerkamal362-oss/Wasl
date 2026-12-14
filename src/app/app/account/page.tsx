import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { Avatar } from "@/components/Avatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { EmailOrGuest } from "@/components/GuestBadge";
import { SaveGuest, SetPassword } from "@/components/SaveGuest";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "حسابي" };

export default async function AccountPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const needsPassword = !user.isGuest && auth.user?.user_metadata?.needs_password === true;
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <h1 className="text-2xl font-bold">حسابي</h1>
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
        <span className="font-semibold">رمزي الشخصي (QR)</span>
        <span className="text-sm text-muted">يمسحه الآخرون بدلاً من كتابة بريدك الإلكتروني</span>
      </Link>
      )}
      <div className="flex items-center justify-between rounded-2xl border border-line p-4">
        <span>الوضع الداكن</span>
        <ThemeToggle />
      </div>
      <div className="rounded-2xl border border-line p-4 text-sm leading-7 text-muted">
        <b className="text-ink">رقمك السري مفعّل.</b> لا تشاركه مع أحد، ولن يطلبه منك وصل أبداً، لا برسالة
        ولا باتصال. بعد 5 محاولات خاطئة يتوقف التأكيد مؤقتاً لمدة 15 دقيقة.
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="h-12 w-full rounded-2xl border border-line font-semibold text-warn-ink hover:bg-warn-bg"
        >
          تسجيل الخروج
        </button>
      </form>
      <p className="text-center text-xs text-muted">وصل سجلّ بين طرفين، وليس عقداً قانونياً.</p>
    </div>
  );
}
