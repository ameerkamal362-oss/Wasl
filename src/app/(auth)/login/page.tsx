import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("تسجيل الدخول") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, notice } = await searchParams;
  return (
    <AuthForm
      mode="login"
      action={signIn}
      next={typeof next === "string" ? next : undefined}
      notice={notice === "confirmed" || notice === "link_expired" ? notice : undefined}
    />
  );
}
