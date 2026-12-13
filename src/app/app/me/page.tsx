import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { MyCode } from "@/components/MyCode";

export const metadata: Metadata = { title: "كودي" };

export default async function MyCodePage() {
  const user = await requireUser();
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5">
      <h1 className="text-2xl font-bold">كودي</h1>
      <MyCode user={user} />
      <p className="rounded-2xl bg-surface p-4 text-center text-sm leading-7">
        خلّي صاحبك يفتح وصل ويكبس <b>«امسح كود»</b> ويصوّر هالكود. بيطلع اسمك عنده فوراً، بدون ما يكتب
        إيميلك.
      </p>
      <Link
        href="/app/new"
        className="flex h-12 items-center justify-center rounded-2xl border border-line font-semibold"
      >
        رجوع لمعاملة جديدة
      </Link>
    </div>
  );
}
