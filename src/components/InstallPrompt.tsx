"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useT } from "@/lib/i18n/client";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const KEY = "wasl-install-dismissed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** One card that offers to put Wasl on the home screen: a button where the browser allows it, steps on iPhone. */
export function InstallPrompt() {
  const t = useT();
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [evt, setEvt] = useState<BIPEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    try {
      if (localStorage.getItem(KEY) || isStandalone()) return;
    } catch {
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setMode("android");
    };
    const onInstalled = () => setMode(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iPhone has no install event: show the steps, but only on a phone-sized screen.
    const timer = setTimeout(() => {
      if (isIOS() && window.innerWidth < 900) setMode((m) => m ?? "ios");
    }, 1500);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setMode(null);
  };

  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === "accepted") dismiss();
    setEvt(null);
    setMode(null);
  };

  if (!mode) return null;

  return (
    <section
      aria-labelledby="install-title"
      className="flex items-start gap-3 rounded-3xl border border-line bg-card p-4"
    >
      <Image src="/icons/icon-192.png" alt="" width={44} height={44} className="shrink-0 rounded-xl border border-line" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <b id="install-title" className="text-sm">
          {t("ثبّت وصل على شاشتك الرئيسية")}
        </b>
        {mode === "android" ? (
          <p className="text-xs leading-6 text-muted">{t("يفتح مثل التطبيق، بضغطة واحدة ودون متصفح.")}</p>
        ) : (
          <p className="text-xs leading-6 text-muted">
            {t("اضغط زر المشاركة")}{" "}
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" className="inline align-[-2px]">
              <path d="M12 3v12 M8 7l4-4 4 4 M5 12v7h14v-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>{" "}
            {t("في Safari، ثم «إضافة إلى الشاشة الرئيسية».")}
          </p>
        )}
        <div className="mt-1 flex items-center gap-2">
          {mode === "android" && (
            <button type="button" onClick={install} className="h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink hover:opacity-90">
              {t("ثبّت")}
            </button>
          )}
          <button type="button" onClick={dismiss} className="h-10 px-2 text-sm text-muted">
            {mode === "android" ? t("ليس الآن") : t("فهمت")}
          </button>
        </div>
      </div>
    </section>
  );
}
