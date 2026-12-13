import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  const initial = user.fullName.trim().charAt(0);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/app" aria-label="وصل، الرئيسية">
            <Logo size={32} />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span
              title={user.email}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-surface font-semibold text-brand"
            >
              {initial}
            </span>
            <form action={signOut}>
              <button
                type="submit"
                className="h-11 rounded-xl px-3 text-sm text-muted hover:bg-surface hover:text-ink"
              >
                خروج
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
