"use client";

import { useTransition } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import type { AuthenticationResponseJSON } from "@simplewebauthn/browser";
import { passkeyAuthOptions } from "@/app/app/passkey/actions";
import { useDevicePasskey, usePasskeySupport } from "@/lib/passkey-device";
import { useT } from "@/lib/i18n/client";

type Props = {
  label: string;
  disabled?: boolean;
  onApproved: (response: AuthenticationResponseJSON) => void;
  onError: (message: string | null) => void;
};

/** Approve with Face ID / fingerprint. Shown only on a device where the user turned it on. */
export function PasskeyButton({ label, disabled, onApproved, onError }: Props) {
  const t = useT();
  const device = useDevicePasskey();
  const supported = usePasskeySupport();
  const [pending, start] = useTransition();

  if (!supported || !device) return null;

  function run() {
    onError(null);
    start(async () => {
      const opts = await passkeyAuthOptions();
      if (!opts.ok || !opts.data) return onError(opts.ok ? t("لم يكتمل التحقق بالبصمة أو Face ID. أدخل رقمك السري بدلاً من ذلك.") : t(opts.error));
      try {
        const response = await startAuthentication({ optionsJSON: opts.data });
        onApproved(response);
      } catch {
        onError(t("لم يكتمل التحقق بالبصمة أو Face ID. أدخل رقمك السري بدلاً من ذلك."));
      }
    });
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={disabled || pending}
      className="flex h-14 w-full max-w-xs items-center justify-center gap-3 rounded-2xl bg-brand text-lg font-bold text-brand-ink disabled:opacity-50"
    >
      <FaceIcon />
      <span className="truncate">{pending ? t("يرجى الانتظار...") : label}</span>
    </button>
  );
}

export function FaceIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden>
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
      <path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16c1.5 1.2 3.5 1.2 5 0" />
    </svg>
  );
}
