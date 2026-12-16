"use client";

import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/client";

/**
 * Turn a guest into a normal account: add an email (confirmed by link), then a
 * password once it is confirmed (Supabase requires that order). Same user, same
 * receipts; nothing is copied or lost.
 */
export function SaveGuest() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError("البريد الإلكتروني غير صحيح.");
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser(
        { email: clean, data: { needs_password: true } },
        { emailRedirectTo: `${window.location.origin}/auth/callback?next=/app/account` },
      );
      if (error) {
        setError(
          /already|registered|exists/i.test(error.message)
            ? "هذا البريد مسجّل بحساب آخر. استخدم بريداً مختلفاً."
            : "تعذّر الحفظ. حاول مرة أخرى بعد قليل.",
        );
        return;
      }
      setSent(clean);
    });
  }

  if (sent) {
    return (
      <div className="rounded-2xl bg-ok-bg p-4 text-sm leading-7 text-ok-ink" role="status">
        {t("أرسلنا رابط التأكيد إلى")} <b dir="ltr">{sent}</b>.{" "}
        {t("افتحه من هذا الهاتف، ثم عيّن كلمة مرور ليصبح حسابك دائماً مع الاحتفاظ بإيصالاتك.")}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-3 rounded-2xl border-2 border-brand p-4"
    >
      <p className="font-bold">{t("احفظ حسابك ببريد إلكتروني")}</p>
      <p className="text-sm leading-6 text-muted">
        {t("حساب الضيف محفوظ على هذا الهاتف فقط، وقد تفقد الوصول إلى إيصالاتك إذا مسحت بيانات المتصفح أو غيّرت هاتفك.")}{" "}
        {t("أضف بريدك الإلكتروني لتتمكن من الدخول من أي جهاز.")}
      </p>
      <input
        type="email"
        dir="ltr"
        inputMode="email"
        autoComplete="email"
        placeholder="name@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label={t("البريد الإلكتروني")}
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
          {t(error)}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50">
        {pending ? t("يرجى الانتظار...") : t("حفظ حسابي")}
      </button>
    </form>
  );
}

/** After the email is confirmed: set a password so the account can log in anywhere. */
export function SetPassword() {
  const t = useT();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    if (password.length < 8) return setError("يجب ألا تقل كلمة المرور عن 8 أحرف.");
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password, data: { needs_password: false } });
      if (error) return setError("تعذّر الحفظ. جرّب كلمة مرور أقوى أو حاول بعد قليل.");
      setDone(true);
    });
  }

  if (done) {
    return (
      <p className="rounded-2xl bg-ok-bg p-4 text-sm text-ok-ink" role="status">
        {t("تم حفظ حسابك. يمكنك الآن الدخول من أي جهاز ببريدك الإلكتروني وكلمة المرور.")}
      </p>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-3 rounded-2xl border-2 border-brand p-4"
    >
      <p className="font-bold">{t("تم تأكيد بريدك ✓ عيّن كلمة مرور")}</p>
      <input
        type="password"
        dir="ltr"
        autoComplete="new-password"
        placeholder={t("8 أحرف أو أكثر")}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-label={t("كلمة المرور")}
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
          {t(error)}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50">
        {pending ? t("يرجى الانتظار...") : t("حفظ كلمة المرور")}
      </button>
    </form>
  );
}
