"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";

const PAY = "M12 5v14 M5 12h14";
const RECEIVE = "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z";

function Action({
  href,
  title,
  sub,
  icon,
  tone,
  guide,
}: {
  href: string;
  title: string;
  sub: string;
  icon: string;
  tone: "brand" | "accent";
  guide: string;
}) {
  const t = useT();
  return (
    <Link
      href={href}
      data-guide={guide}
      className="flex items-center gap-4 rounded-3xl border border-line bg-card p-4 hover:border-brand"
    >
      <span
        className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-white ${
          tone === "brand" ? "bg-brand" : "bg-accent"
        }`}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
          <path d={icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <b className="text-lg">{t(title)}</b>
        <span className="text-sm leading-6 text-muted">{t(sub)}</span>
      </span>
      <span className={`text-2xl ltr:-scale-x-100 ${tone === "brand" ? "text-brand" : "text-accent"}`} aria-hidden="true">
        ‹
      </span>
    </Link>
  );
}

/** The two things people come to do: pay/lend, or receive. */
export function QuickActions({ canCreate }: { canCreate: boolean }) {
  return (
    <div className={`grid gap-3 ${canCreate ? "md:grid-cols-2" : ""}`}>
      {canCreate && (
        <Action
          href="/app/new"
          title="أدفع أو أسلّف"
          sub="أدخل المبلغ، واعرض الرمز للطرف الآخر ليمسحه."
          icon={PAY}
          tone="brand"
          guide="pay"
        />
      )}
      <Action
        href="/scan"
        title={canCreate ? "أستلم مبلغاً" : "امسح الرمز"}
        sub={canCreate ? "امسح رمز المعاملة الظاهر على هاتف من يدفع لك." : "اطلب ممن يدفع لك أن يعرض رمز المعاملة، ثم امسحه هنا."}
        icon={RECEIVE}
        tone="accent"
        guide="receive"
      />
    </div>
  );
}

export function HowItWorks({ guest = false }: { guest?: boolean }) {
  const t = useT();
  const steps = guest
    ? ["يعرض الدافع رمز المعاملة على هاتفه", "تمسح الرمز وتراجع المبلغ واسم الدافع", "تستلم النقود وتؤكد برقمك السري، فيصدر الإيصال"]
    : ["تنشئ المعاملة بالمبلغ", "تسلّم النقود وتؤكد برقمك السري", "يؤكد المستلم، فيصدر الإيصال"];
  return (
    <section aria-labelledby="how" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
      <h2 id="how" className="font-bold">
        {t("كيف يعمل وصل؟")}
      </h2>
      <ol className="flex flex-col gap-2.5">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-sm text-muted">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-ink">
              {i + 1}
            </span>
            {t(s)}
          </li>
        ))}
      </ol>
    </section>
  );
}
