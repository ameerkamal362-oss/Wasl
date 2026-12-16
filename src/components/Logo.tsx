"use client";

import { useT } from "@/lib/i18n/client";

type LogoProps = { size?: number; withName?: boolean; className?: string };

/** Wasl mark: indigo shield with a check and a coral dot. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M24 4 L40 10 V23 C40 33 33 40 24 44 C15 40 8 33 8 23 V10 Z"
        fill="var(--brand)"
      />
      <path
        d="M16 24 L22 30 L32 18"
        fill="none"
        stroke="var(--brand-ink)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="39" cy="9" r="5" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ size = 36, withName = true, className = "" }: LogoProps) {
  const t = useT();
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      {withName && <span className="text-2xl font-bold">{t("وصل")}</span>}
    </span>
  );
}
