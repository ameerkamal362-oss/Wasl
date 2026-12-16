"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { QrScanner, claimPathFromScan } from "@/components/QrScanner";
import { useT } from "@/lib/i18n/client";

export function ScanClient() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const onCode = useCallback(
    (path: string) => {
      setOpen(false);
      router.push(path);
    },
    [router],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand text-lg font-semibold text-brand-ink hover:opacity-90"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 8V5a1 1 0 0 1 1-1h3 M16 4h3a1 1 0 0 1 1 1v3 M20 16v3a1 1 0 0 1-1 1h-3 M8 20H5a1 1 0 0 1-1-1v-3 M4 12h16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        {t("افتح الكاميرا")}
      </button>
      {open && (
        <QrScanner
          onCode={onCode}
          onClose={() => setOpen(false)}
          parse={claimPathFromScan}
          title="امسح رمز المعاملة"
          hint="وجّه الكاميرا نحو الرمز الظاهر على هاتف من يدفع لك"
          wrong="هذا ليس رمز معاملة من وصل. اطلب من الطرف الآخر عرض رمز المعاملة."
        />
      )}
    </>
  );
}
