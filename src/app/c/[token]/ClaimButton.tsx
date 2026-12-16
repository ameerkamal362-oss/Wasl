"use client";

import { useActionState } from "react";
import { claim, type ClaimState } from "./actions";
import { useT } from "@/lib/i18n/client";

export function ClaimButton({ token, label }: { token: string; label: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<ClaimState>(claim.bind(null, token), undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      {state?.error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {t(state.error)}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-14 rounded-2xl bg-brand text-lg font-bold text-brand-ink hover:opacity-90 disabled:opacity-60"
      >
        {pending ? t("يرجى الانتظار...") : label}
      </button>
    </form>
  );
}
