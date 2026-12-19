"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/client";

/**
 * "Continue without an email": a Supabase anonymous account tied to this phone,
 * then a PIN, then on to `next` (the same QR, or the app home).
 */
export function GuestStart({ next, startOpen = false }: { next: string; startOpen?: boolean }) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const clean = name.trim().replace(/\s+/g, " ");

  function go() {
    setError(null);
    if (clean.length < 2) return setError(t("أدخل اسمك (حرفان على الأقل)."));
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInAnonymously({ options: { data: { full_name: clean.slice(0, 60) } } });
      if (error) {
        setError(
          t(
            /anonymous/i.test(error.message)
              ? "الدخول كضيف غير متاح حالياً. سجّل الدخول بالبريد الإلكتروني."
              : "حدث خطأ. حاول مرة أخرى.",
          ),
        );
        return;
      }
      router.replace(`/app/pin?next=${encodeURIComponent(next)}`);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-14 flex-col items-center justify-center rounded-2xl bg-brand font-bold text-brand-ink hover:opacity-90"
      >
        {t("المتابعة كضيف")}
        <span className="text-xs font-normal opacity-90">{t("دون بريد إلكتروني: اسمك ورقم سري فقط")}</span>
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      className="wasl-fade flex flex-col gap-3 rounded-2xl border-2 border-brand p-4"
    >
      <label htmlFor="guest-name" className="font-semibold">
        {t("ما اسمك؟")}
      </label>
      <input
        id="guest-name"
        autoFocus
        autoComplete="name"
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t("الاسم الذي يعرفك به")}
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      <p className="text-xs leading-6 text-muted">
        {t("ستختار بعدها رقماً سرياً (من 4 إلى 6 أرقام) للتأكيد. يُحفظ حساب الضيف على هذا الهاتف فقط، ويمكنك لاحقاً إضافة بريدك الإلكتروني للاحتفاظ بإيصالاتك.")}
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-3 py-2 text-sm text-warn-ink">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || clean.length < 2}
        className="h-13 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50"
      >
        {t(pending ? "يرجى الانتظار..." : "التالي: الرقم السري")}
      </button>
    </form>
  );
}
