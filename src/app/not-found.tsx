import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-5 px-4 py-16 text-center">
      <Logo size={40} />
      <p className="text-6xl font-bold text-brand" dir="ltr">404</p>
      <h1 className="text-xl font-bold">{t("هذه الصفحة غير موجودة")}</h1>
      <p className="max-w-sm text-muted">{t("ربما تغيّر الرابط أو كُتب بشكل خاطئ.")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/app" className="inline-flex h-12 items-center rounded-2xl bg-brand px-6 font-semibold text-brand-ink">
          {t("فتح وصل")}
        </Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-2xl border border-line px-6 font-semibold">
          {t("الصفحة الأولى")}
        </Link>
      </div>
    </div>
  );
}
