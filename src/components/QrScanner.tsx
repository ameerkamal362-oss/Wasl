"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Pulls a personal code out of a scanned Wasl QR (full link or bare code). */
export function codeFromScan(text: string): string | null {
  const bare = text.trim();
  if (/^[0-9a-f]{12}$/.test(bare)) return bare;
  try {
    const url = new URL(bare);
    if (url.origin !== window.location.origin || url.pathname !== "/app/new") return null;
    const to = url.searchParams.get("to") ?? "";
    return /^[0-9a-f]{12}$/.test(to) ? to : null;
  } catch {
    return null;
  }
}

/** Pulls "/c/<token>" out of a scanned transaction QR (same site only). */
export function claimPathFromScan(text: string): string | null {
  try {
    const url = new URL(text.trim());
    if (url.origin !== window.location.origin) return null;
    return /^\/c\/[0-9a-f]{32}$/.test(url.pathname) ? url.pathname : null;
  } catch {
    return null;
  }
}

/** Full-screen camera that reads one Wasl QR, then closes. */
export function QrScanner({
  onCode,
  onClose,
  parse = codeFromScan,
  title = "امسح رمز الطرف الآخر",
  hint = "وجّه الكاميرا نحو الرمز في صفحة «رمزي» لدى الطرف الآخر",
  wrong = "هذا ليس رمز وصل. امسح الرمز من صفحة «رمزي» لدى الطرف الآخر.",
}: {
  onCode: (code: string) => void;
  onClose: () => void;
  parse?: (text: string) => string | null;
  title?: string;
  hint?: string;
  wrong?: string;
}) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let scanner: { stop(): void; destroy(): void } | undefined;

    (async () => {
      const { default: QrScannerLib } = await import("qr-scanner");
      if (stopped || !video.current) return;
      const s = new QrScannerLib(
        video.current,
        (res) => {
          const code = parse(res.data);
          if (code) {
            s.stop();
            if ("vibrate" in navigator) navigator.vibrate?.(30);
            onCode(code);
          } else {
            setError(t(wrong));
          }
        },
        { preferredCamera: "environment", highlightScanRegion: true, maxScansPerSecond: 8 },
      );
      scanner = s;
      try {
        await s.start();
      } catch {
        setError(t("تعذّر فتح الكاميرا. اسمح للموقع باستخدام الكاميرا من إعدادات المتصفح ثم حاول مرة أخرى."));
      }
    })();

    return () => {
      stopped = true;
      scanner?.stop();
      scanner?.destroy();
    };
  }, [onCode, parse, wrong, t]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(title)}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
    >
      <div className="flex items-center justify-between p-4">
        <p className="font-semibold">{t(title)}</p>
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-xl bg-white/15 px-4 font-semibold"
          autoFocus
        >
          {t("إغلاق")}
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <video ref={video} className="h-full w-full object-cover" muted playsInline />
      </div>
      <p className="p-4 text-center text-sm" role="status">
        {error ?? t(hint)}
      </p>
    </div>
  );
}
