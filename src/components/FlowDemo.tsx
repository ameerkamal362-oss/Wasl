"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { LogoMark } from "@/components/Logo";

/**
 * Landing demo: two phones play the whole Wasl flow on a loop.
 * Tap the phones (or the dots) to jump ahead; it keeps playing by itself.
 * Never auto-plays when the visitor prefers reduced motion.
 */

const STEPS = [
  { title: "عامر يُدخل المبلغ", body: "20 ديناراً، حصته من الكشتة، ثم يعرض رمز QR." },
  { title: "أحمد يمسح الرمز", body: "بكاميرا هاتفه، ثم يدخل إلى حسابه أو يتابع كضيف." },
  { title: "عامر يؤكد التسليم", body: "يضغط «سلّمت» برقمه السري لحظة تسليم المبلغ." },
  { title: "أحمد يعدّ المبلغ ويؤكد", body: "بعد استلام المبلغ يضغط «استلمت» برقمه السري." },
  { title: "إيصال مؤكد للطرفين", body: "برقم فريد ووقت محدد، ولا يمكن تعديله أو حذفه." },
] as const;

const STEP_MS = 6500;
const LAST_EXTRA = 2000;

export function FlowDemo() {
  const t = useT();
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Only play while the demo is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible || paused) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), step === 4 ? STEP_MS + LAST_EXTRA : STEP_MS);
    return () => clearTimeout(t);
  }, [step, reduced, visible, paused]);

  const next = () => setStep((s) => (s + 1) % STEPS.length);
  const prev = () => setStep((s) => (s + STEPS.length - 1) % STEPS.length);
  const playing = !reduced && !paused;

  return (
    <div
      ref={root}
      className="flex flex-col items-center gap-6"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={next}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            next();
          }
        }}
        aria-label={t("الخطوة التالية: {title}", { title: t(STEPS[(step + 1) % STEPS.length].title) })}
        className="group flex w-full cursor-pointer items-start justify-center gap-3 rounded-3xl py-2 select-none sm:gap-8 [&_*]:pointer-events-none"
      >
        <Phone who={t("عامر")} role={t("الدافع")} tone="brand">
          <AmerScreen step={step} />
        </Phone>
        <Wire active={step === 2 || step === 3} done={step === 4} />
        <Phone who={t("أحمد")} role={t("المستلم")} tone="accent">
          <AhmadScreen step={step} />
        </Phone>
      </div>

      <div className="flex w-full max-w-xl flex-col items-center gap-4 text-center">
        <span className="block h-1 w-40 overflow-hidden rounded-full bg-line" aria-hidden="true">
          {playing && (
            <span
              key={step}
              className="wasl-progress block h-full rounded-full bg-brand"
              style={{ animationDuration: `${step === 4 ? STEP_MS + LAST_EXTRA : STEP_MS}ms` }}
            />
          )}
        </span>
        <p aria-live="polite" className="min-h-16">
          <span className="block text-lg font-bold">
            {step + 1}. {t(STEPS[step].title)}
          </span>
          <span className="text-muted">{t(STEPS[step].body)}</span>
        </p>
        <div className="flex items-center gap-1" role="group" aria-label={t("التحكم بالعرض")}>
          <button
            type="button"
            onClick={prev}
            aria-label={t("الخطوة السابقة")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink hover:bg-surface"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="ltr:-scale-x-100">
              <path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        <div className="flex items-center" role="group" aria-label={t("خطوات العرض")}>
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(i)}
              aria-label={t("الخطوة {n}: {title}", { n: i + 1, title: t(s.title) })}
              aria-current={i === step ? "step" : undefined}
              className="flex h-11 w-9 items-center justify-center"
            >
              <span
                className={`block h-2.5 rounded-full transition-all duration-300 ${
                  i === step ? "w-7 bg-brand" : i < step ? "w-2.5 bg-brand/50" : "w-2.5 bg-line"
                }`}
              />
            </button>
          ))}
        </div>
          <button
            type="button"
            onClick={next}
            aria-label={t("الخطوة التالية")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink hover:bg-surface"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="ltr:-scale-x-100">
              <path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="-mt-2 h-9 rounded-full px-3 text-sm text-muted hover:text-ink"
          >
            {paused ? t("▶ تشغيل تلقائي") : t("❚❚ إيقاف مؤقت")}
          </button>
        )}
      </div>
    </div>
  );
}

function Phone({
  who,
  role,
  tone,
  children,
}: {
  who: string;
  role: string;
  tone: "brand" | "accent";
  children: React.ReactNode;
}) {
  return (
    <div className="flex w-[9.5rem] shrink-0 flex-col items-center gap-2 sm:w-52">
      <div className="relative aspect-[9/18] w-full rounded-[2rem] border-[6px] border-ink/90 bg-card p-2.5 shadow-xl shadow-brand/10 transition-transform duration-200 group-hover:-translate-y-1 group-active:scale-[0.98] sm:p-3">
        <span className="absolute top-1.5 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-ink/80" />
        <div className="flex h-full flex-col overflow-hidden rounded-[1.25rem] bg-bg pt-3 text-[11px] sm:text-xs">
          {children}
        </div>
      </div>
      <span className="flex items-center gap-1.5 text-sm">
        <span className={`h-2 w-2 rounded-full ${tone === "brand" ? "bg-brand" : "bg-accent"}`} />
        <b>{who}</b>
        <span className="text-muted">· {role}</span>
      </span>
    </div>
  );
}

function Wire({ active, done }: { active: boolean; done: boolean }) {
  return (
    <div className="relative -mt-8 hidden h-1 w-16 self-center rounded-full bg-line sm:block">
      <span
        className={`absolute inset-y-0 right-0 rounded-full bg-brand transition-all duration-700 ${
          done ? "w-full" : active ? "w-1/2" : "w-0"
        }`}
      />
    </div>
  );
}

/** Each screen fades in when its step starts. */
function Screen({ show, children }: { show: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return <div className="wasl-fade flex flex-1 flex-col items-center gap-2 px-2 text-center">{children}</div>;
}

function Amount({ small }: { small?: boolean }) {
  const t = useT();
  return (
    <span className="flex flex-col items-center">
      <b className={`whitespace-nowrap ${small ? "text-base sm:text-lg" : "text-xl sm:text-2xl"}`} dir="ltr">
        20.000 <small className="text-[10px]">{t("د.ك")}</small>
      </b>
      <span className="text-[10px] text-brand">{t("عشرون ديناراً")}</span>
    </span>
  );
}

function Btn({ children, soft }: { children: React.ReactNode; soft?: boolean }) {
  return (
    <span
      className={`mt-auto mb-2 flex h-8 w-full items-center justify-center rounded-xl font-semibold sm:h-9 ${
        soft ? "bg-surface text-muted" : "bg-brand text-brand-ink"
      }`}
    >
      {children}
    </span>
  );
}

function PinDots({ filling }: { filling: boolean }) {
  return (
    <span className="flex gap-1.5" dir="ltr">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-full border border-brand ${filling ? "wasl-dot" : ""}`}
          style={filling ? { animationDelay: `${300 + i * 250}ms` } : undefined}
        />
      ))}
    </span>
  );
}

function Done() {
  const t = useT();
  return (
    <>
      <svg width="56" height="56" viewBox="0 0 48 48" className="wasl-pop mt-4">
        <path d="M24 4 L40 10 V23 C40 33 33 40 24 44 C15 40 8 33 8 23 V10 Z" fill="var(--brand)" />
        <path
          className="wasl-draw"
          d="M16 24 L22 30 L32 18"
          fill="none"
          stroke="var(--brand-ink)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="39" cy="9" r="5" fill="var(--accent)" />
      </svg>
      <b>{t("تم تأكيد الإيصال")}</b>
      <Amount small />
      <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[10px] text-ok-ink">{t("أكّدها الطرفان")}</span>
      <span className="text-[10px] text-muted" dir="ltr">
        WSL-2026-000123
      </span>
    </>
  );
}

function AmerScreen({ step }: { step: number }) {
  const t = useT();
  return (
    <>
      <Screen show={step === 0}>
        <span className="text-muted">{t("معاملة جديدة")}</span>
        <span className="flex w-full rounded-lg bg-surface p-0.5 text-[10px]">
          <span className="flex-1 rounded-md bg-card py-1 font-semibold">{t("دفعة نقدية")}</span>
          <span className="flex-1 py-1 text-muted">{t("سلفة")}</span>
        </span>
        <span className="mt-2 w-full rounded-xl border-2 border-brand py-2">
          <Amount />
        </span>
        <span className="w-full rounded-lg bg-surface py-1.5 text-muted">{t("حصتي من الكشتة")}</span>
        <Btn>{t("اعرض رمز QR")}</Btn>
      </Screen>
      <Screen show={step === 1}>
        <span className="text-muted">{t("اطلب منه مسح الرمز")}</span>
        <QrArt />
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          {t("بانتظار المسح · 9:41")}
        </span>
        <Amount small />
      </Screen>
      <Screen show={step === 2}>
        <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[10px] text-ok-ink">{t("مسح أحمد الرمز ✓")}</span>
        <span className="text-muted">{t("أنت تسلّم أحمد مبلغاً نقدياً")}</span>
        <Amount />
        <span className="mt-1 text-[10px] text-muted">{t("رقمك السري")}</span>
        <PinDots filling />
        <Btn>{t("سلّمت 20.000")}</Btn>
      </Screen>
      <Screen show={step === 3}>
        <span className="mt-4 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-brand">
          {t("ضغطت «سلّمت» ✓")}
        </span>
        <Amount small />
        <span className="flex items-center gap-1 text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          {t("بانتظار تأكيد أحمد")}
        </span>
        <span className="text-[10px] text-muted">{t("لا تغادر قبل تأكيده")}</span>
      </Screen>
      <Screen show={step === 4}>
        <Done />
      </Screen>
    </>
  );
}

function AhmadScreen({ step }: { step: number }) {
  const t = useT();
  return (
    <>
      <Screen show={step === 0}>
        <span className="mt-6 text-muted">{t("الكاميرا")}</span>
        <span className="flex aspect-square w-4/5 items-center justify-center rounded-2xl bg-ink/85 text-[10px] text-white/70">
          {t("وجّهها نحو الرمز")}
        </span>
      </Screen>
      <Screen show={step === 1}>
        <span className="text-muted">{t("الكاميرا")}</span>
        <span className="relative flex aspect-square w-4/5 items-center justify-center overflow-hidden rounded-2xl bg-ink/85 p-3">
          <QrArt dim />
          <span className="wasl-scan absolute inset-x-2 h-0.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />
        </span>
        <span className="mt-1 flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-[10px]">
          <LogoMark size={12} /> {t("فتح وصل")}
        </span>
      </Screen>
      <Screen show={step === 2}>
        <span className="text-muted">{t("عامر يسلّمك مبلغاً نقدياً")}</span>
        <Amount />
        <span className="text-[10px] text-muted">{t("حصتي من الكشتة")}</span>
        <span className="w-full rounded-lg bg-surface p-1.5 text-[10px]">
          <b>{t("عامر")}</b> · <span dir="ltr">amer@…</span>
        </span>
        <span className="mt-auto mb-2 flex items-center gap-1 text-[10px] text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          {t("بانتظار تأكيد عامر للتسليم")}
        </span>
      </Screen>
      <Screen show={step === 3}>
        <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[10px] text-ok-ink">{t("أكّد عامر التسليم")}</span>
        <Amount />
        <span className="mt-1 text-[10px] text-muted">{t("رقمك السري")}</span>
        <PinDots filling />
        <Btn>{t("استلمت 20.000")}</Btn>
        <span className="-mt-1 mb-1 text-[10px] text-warn-ink">{t("المبلغ غير صحيح؟ رفض")}</span>
      </Screen>
      <Screen show={step === 4}>
        <Done />
      </Screen>
    </>
  );
}

/** A decorative QR-like pattern (not scannable on purpose). */
function QrArt({ dim }: { dim?: boolean }) {
  const cells = [
    "1110101", "1010011", "1110110", "0001010", "1011101", "0110001", "1101011",
  ];
  return (
    <svg viewBox="0 0 7 7" className={`aspect-square w-4/5 ${dim ? "opacity-80" : ""}`} shapeRendering="crispEdges">
      <rect width="7" height="7" fill="#fff" />
      {cells.flatMap((row, y) =>
        [...row].map((c, x) => (c === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#1E1B4B" /> : null)),
      )}
    </svg>
  );
}
