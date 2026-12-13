import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "أكّد إيميلك" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  const address = typeof email === "string" ? email : "";
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl bg-surface p-8 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-card">
        <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="var(--brand)" strokeWidth="2" />
          <path d="M4 7l8 6 8-6" fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </span>
      <h1 className="text-2xl font-bold">شيّك إيميلك</h1>
      <p className="leading-7 text-muted">
        بعتنالك رابط تأكيد على{" "}
        {address ? (
          <b dir="ltr" className="text-ink">
            {address}
          </b>
        ) : (
          "إيميلك"
        )}
        . اضغط عليه وبعدها بتعمل رقمك السري.
      </p>
      <p className="text-sm text-muted">ما وصلك؟ شوف الـ Spam، أو استنى دقيقة.</p>
      <Link href="/login" className="text-sm font-semibold text-brand">
        رجوع للدخول
      </Link>
    </div>
  );
}
