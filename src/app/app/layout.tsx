import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppNav } from "@/components/AppNav";
import { Avatar } from "@/components/Avatar";
import { LiveToasts } from "@/components/LiveToasts";
import { requireUser } from "@/lib/auth";
import { listMyTx, myTurn } from "@/lib/tx";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  const txs = await listMyTx();
  const pending = txs.filter((t) => myTurn(t, user.id)).length;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <LiveToasts me={user.id} />
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/app" aria-label="وصل، الرئيسية">
            <Logo size={32} />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/app/account" aria-label="حسابي" title={user.email ?? "ضيف"}>
              <Avatar id={user.id} name={user.fullName} size={40} />
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-8 px-4 pt-6 pb-28 md:pb-10">
        <AppNav pending={pending} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
