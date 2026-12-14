import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { MyCode } from "@/components/MyCode";

export const metadata: Metadata = { title: "رمزي" };

export default async function MyCodePage() {
  const user = await requireUser();
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5">
      <h1 className="text-2xl font-bold">رمزي الشخصي</h1>
      <MyCode user={user} />
      <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7">
        يفتح الطرف الآخر وصل ويضغط <b>«امسح رمزاً»</b> ثم يمسح هذا الرمز، فيظهر اسمك لديه فوراً دون كتابة
        بريدك الإلكتروني.
      </p>
      <Link
        href="/app/new"
        className="flex h-12 items-center justify-center rounded-2xl border border-line font-semibold"
      >
        العودة إلى معاملة جديدة
      </Link>
    </div>
  );
}
