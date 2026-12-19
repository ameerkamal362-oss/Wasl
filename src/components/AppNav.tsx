"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";

const ICONS = {
  home: "M4 11 L12 4 L20 11 V20 H4 Z",
  people:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M17 11a3 3 0 1 0 0-6 M21 20c0-2.6-1.7-4.8-4-5.6",
  requests: "M5 4 H19 V20 L15.5 17.5 L12 20 L8.5 17.5 L5 20 Z M9 10 L11 12 L15 8",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7",
  plus: "M12 5 V19 M5 12 H19",
  scan: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z",
};

const ITEMS = [
  { href: "/app", label: "الرئيسية", icon: ICONS.home },
  { href: "/app/people", label: "الأشخاص", icon: ICONS.people },
  { href: "/app/requests", label: "الطلبات", icon: ICONS.requests, badge: true },
  { href: "/app/account", label: "حسابي", icon: ICONS.account },
];

function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isActive(path: string, href: string) {
  return href === "/app" ? path === "/app" : path.startsWith(href);
}

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="absolute -end-2 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Bottom bar with a centre "+" on phones, sidebar on desktop. Guests get "scan" instead of "+". */
export function AppNav({ pending, guest = false }: { pending: number; guest?: boolean }) {
  const t = useT();
  const main = guest
    ? { href: "/scan", label: "امسح الرمز", icon: ICONS.scan }
    : { href: "/app/new", label: "معاملة جديدة", icon: ICONS.plus };
  const path = usePathname();
  const [a, b, c, d] = ITEMS;

  const tab = (it: (typeof ITEMS)[number]) => {
    const on = isActive(path, it.href);
    return (
      <Link
        key={it.href}
        href={it.href}
        data-guide={it.badge ? "requests" : undefined}
        aria-current={on ? "page" : undefined}
        className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs ${on ? "font-semibold text-brand" : "text-muted"}`}
      >
        <span className="relative">
          <Icon d={it.icon} />
          {it.badge && <Badge count={pending} />}
        </span>
        {t(it.label)}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label={t("التنقل")}
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto flex max-w-md items-end px-2">
          {tab(a)}
          {tab(b)}
          <div className="flex flex-1 justify-center">
            <Link
              href={main.href}
              aria-label={t(main.label)}
              className={`-mt-6 flex h-14 w-14 items-center justify-center rounded-full shadow-lg ${
                guest ? "bg-accent text-white shadow-accent/30" : "bg-brand text-brand-ink shadow-brand/30"
              }`}
            >
              <Icon d={main.icon} size={guest ? 26 : 28} />
            </Link>
          </div>
          {tab(c)}
          {tab(d)}
        </div>
      </nav>

      <aside aria-label={t("التنقل")} className="hidden w-60 shrink-0 md:block">
        <div className="sticky top-6 flex flex-col gap-1">
          <Link
            href={main.href}
            className={`mb-3 flex h-12 items-center justify-center gap-2 rounded-2xl font-semibold hover:opacity-90 ${
              guest ? "bg-accent text-white" : "bg-brand text-brand-ink"
            }`}
          >
            <Icon d={main.icon} size={20} /> {t(main.label)}
          </Link>
          {ITEMS.map((it) => {
            const on = isActive(path, it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                data-guide={it.badge ? "requests" : undefined}
                aria-current={on ? "page" : undefined}
                className={`flex h-12 items-center gap-3 rounded-xl px-3 ${on ? "bg-surface font-semibold text-brand" : "text-muted hover:bg-surface hover:text-ink"}`}
              >
                <span className="relative">
                  <Icon d={it.icon} size={22} />
                </span>
                <span className="flex-1">{t(it.label)}</span>
                {it.badge && pending > 0 && (
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">
                    {pending}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </aside>
    </>
  );
}
