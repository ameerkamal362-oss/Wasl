import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";
import { GuestStart } from "@/components/GuestStart";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("الدخول كضيف") };
}

const CAN = [
  { ok: true, text: "تأكيد أو رفض المبالغ التي تستلمها، برقمك السري." },
  { ok: true, text: "إيصال مؤكد من الطرفين لكل معاملة." },
  { ok: false, text: "إنشاء معاملة أو سلفة يحتاج حساباً بالبريد الإلكتروني." },
];

/** Enter Wasl with a name and a PIN only (Supabase anonymous account). */
export default async function GuestPage() {
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect("/app");

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" aria-label={t("وصل، الصفحة الرئيسية")}>
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-12 md:items-center">
        <div className="wasl-fade flex w-full max-w-md flex-col gap-6">
          <div className="flex flex-col gap-2 text-center">
            <h1 className="text-2xl font-bold">{t("الدخول كضيف")}</h1>
            <p className="text-muted">{t("دون بريد إلكتروني: اسمك ورقم سري فقط.")}</p>
          </div>
          <ul className="flex flex-col gap-2.5 rounded-3xl bg-surface p-5">
            {CAN.map((c) => (
              <li key={c.text} className="flex items-start gap-3 text-sm leading-6">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    c.ok ? "bg-ok-bg text-ok-ink" : "bg-warn-bg text-warn-ink"
                  }`}
                >
                  {c.ok ? "✓" : "!"}
                </span>
                <span className={c.ok ? "" : "text-muted"}>{t(c.text)}</span>
              </li>
            ))}
          </ul>
          <GuestStart next="/app" startOpen />
          <p className="text-center text-sm text-muted">
            {t("لديك حساب؟")}{" "}
            <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-brand">
              {t("سجّل الدخول")}
            </Link>
            {" · "}
            <Link href="/signup" className="inline-flex min-h-11 items-center font-semibold text-brand">
              {t("حساب جديد")}
            </Link>
          </p>
        </div>
      </main>
      <p className="px-4 pb-6 text-center text-xs text-muted">{t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}</p>
    </div>
  );
}
