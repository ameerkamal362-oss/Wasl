import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPinStatus } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { PinSetup } from "./PinSetup";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("الرقم السري") };
}

export default async function PinPage({ searchParams }: PageProps<"/app/pin">) {
  const t = await getT();
  const { next: nextParam } = await searchParams;
  const next = safeNext(typeof nextParam === "string" ? nextParam : null);
  const pin = await getPinStatus();
  if (pin.has_pin) redirect(next);

  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface">
        <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="var(--brand)" strokeWidth="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="var(--brand)" strokeWidth="2" />
        </svg>
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{t("اختر رقمك السري")}</h1>
        <p className="leading-7 text-muted">
          {t("ستستخدمه لتأكيد كل إيصال. يختلف عن كلمة المرور، ولا يعرفه أحد غيرك.")}
        </p>
      </div>
      <PinSetup next={next} />
      <p className="w-full rounded-xl bg-warn-bg px-4 py-2 text-xs text-warn-ink">
        {t("لن يطلب منك وصل رقمك السري أبداً، لا برسالة ولا باتصال.")}
      </p>
    </section>
  );
}
