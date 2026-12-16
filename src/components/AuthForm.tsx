"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/app/(auth)/actions";
import { LogoMark } from "@/components/Logo";
import { useT } from "@/lib/i18n/client";
import { GoogleButton } from "@/components/GoogleButton";
import { googleEnabled } from "@/lib/flags";

type Mode = "signup" | "login";

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-card px-4 text-base text-ink placeholder:text-muted/70 focus:border-brand";

export function AuthForm({
  mode,
  action,
  next,
  notice,
}: {
  mode: Mode;
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  next?: string;
  notice?: "confirmed" | "link_expired";
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(action, {});
  const isSignup = mode === "signup";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <LogoMark size={52} />
        <h1 className="text-2xl font-bold">{isSignup ? t("أنشئ حسابك المجاني") : t("مرحباً بعودتك")}</h1>
        <p className="text-sm text-muted">
          {isSignup ? t("يستغرق دقيقة واحدة، ثم تختار رقمك السري.") : t("سجّل الدخول لمتابعة إيصالاتك.")}
        </p>
      </div>

      {notice === "confirmed" && !state.error && (
        <p role="status" className="rounded-2xl bg-ok-bg px-4 py-3 text-center text-sm text-ok-ink">
          {t("✓ تم تأكيد بريدك الإلكتروني. سجّل الدخول بكلمة المرور لإكمال الإعداد.")}
        </p>
      )}
      {notice === "link_expired" && !state.error && (
        <p role="alert" className="rounded-2xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {t("انتهت صلاحية رابط التأكيد أو سبق استخدامه. جرّب تسجيل الدخول، وإن لم يُؤكَّد بريدك أنشئ الحساب مجدداً.")}
        </p>
      )}

      <nav aria-label={t("نوع الدخول")} className="grid grid-cols-2 rounded-2xl bg-surface p-1">
        <Link
          href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}
          aria-current={isSignup ? "page" : undefined}
          className={`flex h-11 items-center justify-center rounded-xl text-sm ${
            isSignup ? "bg-card font-semibold shadow-sm" : "text-muted"
          }`}
        >
          {t("حساب جديد")}
        </Link>
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          aria-current={!isSignup ? "page" : undefined}
          className={`flex h-11 items-center justify-center rounded-xl text-sm ${
            !isSignup ? "bg-card font-semibold shadow-sm" : "text-muted"
          }`}
        >
          {t("تسجيل الدخول")}
        </Link>
      </nav>

      {googleEnabled && (
        <>
          <GoogleButton next={next} />
          <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            {t("أو بالبريد الإلكتروني")}
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form action={formAction} className="flex flex-col gap-4" noValidate>
        {next && <input type="hidden" name="next" value={next} />}
        {isSignup && (
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            {t("الاسم")}
            <input
              name="full_name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={60}
              defaultValue={state.values?.full_name}
              className={inputCls}
              placeholder={t("مثال: عامر كمال")}
            />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          {t("البريد الإلكتروني")}
          <input
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={state.values?.email}
            className={`${inputCls} text-start`}
            placeholder="name@example.com"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          {t("كلمة المرور")}
          <input
            name="password"
            type="password"
            dir="ltr"
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            minLength={isSignup ? 8 : undefined}
            className={inputCls}
          />
          {isSignup && <span className="text-xs">{t("8 أحرف على الأقل")}</span>}
        </label>

        {state.error && (
          <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-ink">
            {t(state.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="h-13 rounded-2xl bg-brand text-lg font-semibold text-brand-ink hover:opacity-90 disabled:opacity-60"
        >
          {pending ? t("يرجى الانتظار...") : isSignup ? t("إنشاء الحساب") : t("تسجيل الدخول")}
        </button>
      </form>

      {!next && (
        <Link
          href="/scan"
          className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 hover:bg-surface"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="flex flex-1 flex-col">
            <b className="text-sm">{t("تستلم مبلغاً؟ أكمل كضيف")}</b>
            <span className="text-xs text-muted">{t("امسح رمز المعاملة دون إنشاء حساب")}</span>
          </span>
          <span className="text-brand ltr:-scale-x-100" aria-hidden="true">‹</span>
        </Link>
      )}
    </div>
  );
}
