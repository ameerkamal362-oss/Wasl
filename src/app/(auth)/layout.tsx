import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";
import { getT } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getT();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" aria-label={t("وصل، الصفحة الرئيسية")}>
          <Logo size={32} />
        </Link>
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-12 md:items-center">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <p className="px-4 pb-6 text-center text-xs text-muted">{t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}</p>
    </div>
  );
}
