import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";
import { ScanClient } from "./ScanClient";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("امسح رمز المعاملة") };
}

const STEPS = [
  "اطلب ممن يدفع لك أن يعرض رمز المعاملة على هاتفه.",
  "امسح الرمز، وستظهر لك تفاصيل المبلغ واسم الدافع.",
  "أكمل بحسابك، أو كضيف باسمك ورقم سري فقط.",
];

export default async function ScanPage() {
  const t = await getT();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const signedIn = Boolean(data.user);
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link href={signedIn ? "/app" : "/"} aria-label={t("وصل، الصفحة الرئيسية")}>
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-12 md:items-center">
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="flex flex-col gap-2 text-center">
            <h1 className="text-2xl font-bold">{t("تستلم مبلغاً نقدياً؟")}</h1>
            <p className="text-muted">{t("امسح رمز المعاملة، ولا حاجة لإنشاء حساب.")}</p>
          </div>
          <ol className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-start gap-3 text-sm leading-6">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink">
                  {i + 1}
                </span>
                {t(s)}
              </li>
            ))}
          </ol>
          <ScanClient />
          {signedIn ? (
            <Link href="/app" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand">
              {t("رجوع إلى الرئيسية")}
            </Link>
          ) : (
            <p className="text-center text-sm text-muted">
              {t("لديك حساب؟")}{" "}
              <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-brand">
                {t("سجّل الدخول")}
              </Link>
            </p>
          )}
        </div>
      </main>
      <p className="px-4 pb-6 text-center text-xs text-muted">{t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}</p>
    </div>
  );
}
