"use client";

import { useT } from "@/lib/i18n/client";

/** Shown wherever a person without an email appears, so the other side knows before handing cash. */
export function GuestBadge({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <span
      className={`inline-flex items-center rounded-full border border-dispute-line/40 bg-dispute-bg px-2 py-0.5 text-xs font-semibold text-dispute-ink ${className}`}
    >
      {t("ضيف · بدون بريد إلكتروني")}
    </span>
  );
}

/** Email if there is one, otherwise the guest badge. */
export function EmailOrGuest({ email, className = "" }: { email: string | null | undefined; className?: string }) {
  if (!email) return <GuestBadge className={className} />;
  return (
    <span dir="ltr" className={`truncate text-start text-muted ${className}`}>
      {email}
    </span>
  );
}
