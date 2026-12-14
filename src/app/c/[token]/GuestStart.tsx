"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * "Continue without an email": a Supabase anonymous account tied to this phone,
 * then a PIN, then straight back to the same QR.
 */
export function GuestStart({ next }: { next: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const clean = name.trim().replace(/\s+/g, " ");

  function go() {
    setError(null);
    if (clean.length < 2) return setError("اكتب اسمك (حرفين على الأقل).");
    start(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInAnonymously({ options: { data: { full_name: clean.slice(0, 60) } } });
      if (error) {
        setError(
          /anonymous/i.test(error.message)
            ? "الدخول كضيف مش مفعّل حالياً. ادخل بالإيميل."
            : "صار خطأ. جرّب كمان مرة.",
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
        كمّل كضيف
        <span className="text-xs font-normal opacity-90">بدون إيميل: اسمك ورقم سري بس</span>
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
        شو اسمك؟
      </label>
      <input
        id="guest-name"
        autoFocus
        autoComplete="name"
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="الاسم اللي بيعرفك فيه"
        className="h-12 rounded-xl border border-line bg-card px-4 text-base focus:border-brand"
      />
      <p className="text-xs leading-6 text-muted">
        بعدها بتعمل رقم سري (4 لـ 6 أرقام) وبتأكد بيه. الحساب محفوظ على هالتلفون بس، وبتقدر تضيف إيميلك بعدين عشان
        ما تخسر وصولاتك.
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
        {pending ? "لحظة..." : "التالي: الرقم السري"}
      </button>
    </form>
  );
}
