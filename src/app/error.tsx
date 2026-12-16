"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/lib/i18n/client";

/** Shown instead of a blank crash page when something fails (e.g. no connection). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-5 px-4 py-16 text-center" role="alert">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-warn-bg text-3xl text-warn-ink" aria-hidden="true">
        !
      </span>
      <h1 className="text-xl font-bold">{t("حدث خطأ غير متوقع")}</h1>
      <p className="max-w-sm text-muted">
        {t("تحقّق من اتصالك بالإنترنت ثم حاول مرة أخرى. لم يتغيّر أي شيء في معاملاتك.")}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className="h-12 rounded-2xl bg-brand px-6 font-semibold text-brand-ink">
          {t("حاول مرة أخرى")}
        </button>
        <Link href="/app" className="inline-flex h-12 items-center rounded-2xl border border-line px-6 font-semibold">
          {t("فتح وصل")}
        </Link>
      </div>
    </div>
  );
}
