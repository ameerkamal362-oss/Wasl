"use client";

import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Turn a guest into a normal account: add an email (confirmed by link), then a
 * password once it is confirmed (Supabase requires that order). Same user, same
 * receipts; nothing is copied or lost.
 */
export function SaveGuest() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError("الإيميل مش صحيح.");
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser(
        { email: clean, data: { needs_password: true } },
        { emailRedirectTo: `${window.location.origin}/auth/callback?next=/app/account` },
      );
      if (error) {
        setError(
          /already|registered|exists/i.test(error.message)
            ? "هالإيميل إله حساب بوصل. استعمل إيميل ثاني."
            : "ما زبط. جرّب كمان مرة بعد شوي.",
        );
        return;
      }
      setSent(clean);
    });
  }

  if (sent) {
    return (
      <div className="rounded-2xl bg-ok-bg p-4 text-sm leading-7 text-ok-ink" role="status">
        بعتنا رابط تأكيد على <b dir="ltr">{sent}</b>. افتحه من نفس التلفون، وبعدها بتعيّن كلمة سر وبيصير حسابك عادي بنفس الوصولات.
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
      <p className="font-bold">احفظ حسابك بإيميل</p>
      <p className="text-sm leading-6 text-muted">
        حساب الضيف محفوظ على هالتلفون بس. إذا مسحت المتصفح أو غيّرت التلفون بتخسر وصولاتك من عندك. ضيف إيميل
        وبتقدر تدخل من أي مكان.
      </p>
      <input
        type="email"
        dir="ltr"
        inputMode="email"
        autoComplete="email"
        placeholder="name@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label="الإيميل"
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50">
        {pending ? "لحظة..." : "احفظ حسابي"}
      </button>
    </form>
  );
}

/** After the email is confirmed: set a password so the account can log in anywhere. */
export function SetPassword() {
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    if (password.length < 8) return setError("كلمة السر 8 أحرف على الأقل.");
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password, data: { needs_password: false } });
      if (error) return setError("ما زبط. جرّب كلمة سر أقوى أو بعد شوي.");
      setDone(true);
    });
  }

  if (done) {
    return (
      <p className="rounded-2xl bg-ok-bg p-4 text-sm text-ok-ink" role="status">
        تمام، حسابك صار كامل. بتقدر تدخل من أي تلفون بإيميلك وكلمة السر.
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
      <p className="font-bold">إيميلك تأكد ✓ عيّن كلمة سر</p>
      <input
        type="password"
        dir="ltr"
        autoComplete="new-password"
        placeholder="8 أحرف أو أكثر"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-label="كلمة السر"
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50">
        {pending ? "لحظة..." : "احفظ كلمة السر"}
      </button>
    </form>
  );
}
