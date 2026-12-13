import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPinStatus, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "الرئيسية" };

export default async function AppHome() {
  const [user, pin] = await Promise.all([requireUser(), getPinStatus()]);
  if (!pin.has_pin) redirect("/app/pin");

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">مرحبا {user.fullName.split(" ")[0]} 👋</h1>
      <div className="rounded-3xl bg-brand p-6 text-brand-ink">
        <p className="text-sm opacity-85">حسابك جاهز ورقمك السري مفعّل</p>
        <p className="mt-1 text-2xl font-bold">قريباً هون: معاملاتك ووصولاتك</p>
      </div>
    </section>
  );
}
