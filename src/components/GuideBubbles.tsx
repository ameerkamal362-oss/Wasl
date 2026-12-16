"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";

export type GuideStep = { target: string; title: string; text: string };

const KEY = "wasl-guide-v1";
const MAX_W = 384;
const PAD = 6;

/** Visible element for a data-guide name (the nav exists twice: phone bar and desktop sidebar). */
function findTarget(name: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`);
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/** First-visit tips that point at the real buttons. Shown once, skippable. */
/** Seen-flag is per account, so a new account on the same browser still gets the tips. */
export function GuideBubbles({ steps: all, userId }: { steps: GuideStep[]; userId: string }) {
  const key = `${KEY}:${userId}`;
  const t = useT();
  const [steps, setSteps] = useState<GuideStep[]>([]);
  const [i, setI] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      // Only point at buttons that are on this screen.
      const here = all.filter((s) => findTarget(s.target));
      if (here.length) {
        setSteps(here);
        setI(0);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [all, key]);

  const step = i === null ? null : steps[i];

  const measure = useCallback(() => {
    if (!step) return;
    const el = findTarget(step.target);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const raf = requestAnimationFrame(measure);
    const t = setTimeout(measure, 350);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [step, measure]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setI(null);
  }, [key]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, finish]);

  if (!step || i === null || !rect) return null;

  const next = () => (i + 1 < steps.length ? setI(i + 1) : finish());
  const vh = window.innerHeight;
  const below = rect.bottom + 190 < vh;
  const bubbleTop = below ? rect.bottom + 14 : Math.max(12, rect.top - 14);
  // Anchor the bubble under/over its target (not page-centred), kept inside the screen.
  const vw = window.innerWidth;
  const width = Math.min(MAX_W, vw - 32);
  const center = rect.left + rect.width / 2;
  const left = Math.min(Math.max(center - width / 2, 16), vw - width - 16);
  const arrowLeft = Math.min(Math.max(center - left - 8, 20), width - 36);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button type="button" aria-label={t("إغلاق الإرشاد")} className="absolute inset-0 cursor-default" onClick={finish} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded-3xl ring-4 ring-white transition-all duration-300"
        style={{
          top: rect.top - PAD,
          left: rect.left - PAD,
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
          boxShadow: "0 0 0 9999px rgba(30,27,75,.6)",
        }}
      />
      <div
        className="absolute flex flex-col gap-3 rounded-2xl bg-card p-4 text-ink shadow-2xl transition-all duration-300"
        style={below ? { top: bubbleTop, left, width } : { top: bubbleTop, left, width, transform: "translateY(-100%)" }}
      >
        <span
          aria-hidden="true"
          className="absolute h-4 w-4 rotate-45 bg-card"
          style={below ? { top: -8, left: arrowLeft } : { bottom: -8, left: arrowLeft }}
        />
        <div className="flex items-center justify-between">
          <b id="guide-title" className="text-base">
            {t(step.title)}
          </b>
          <span className="text-xs text-muted">
            {t("{n} من {total}", { n: i + 1, total: steps.length })}
          </span>
        </div>
        <p className="text-sm leading-7 text-muted">{t(step.text)}</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={next}
            autoFocus
            className="h-11 rounded-xl bg-brand px-5 font-semibold text-brand-ink hover:opacity-90"
          >
            {i + 1 < steps.length ? t("فهمت") : t("ابدأ")}
          </button>
          {i + 1 < steps.length && (
            <button type="button" onClick={finish} className="h-11 px-2 text-sm text-muted">
              {t("تخطَّ الكل")}
            </button>
          )}
          <span className="flex-1" />
          <span className="flex gap-1" aria-hidden="true">
            {steps.map((s, n) => (
              <i key={s.target} className={`h-1.5 rounded-full ${n === i ? "w-5 bg-brand" : "w-1.5 bg-line"}`} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
