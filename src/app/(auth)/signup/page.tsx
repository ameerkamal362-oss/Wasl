import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("حساب جديد") };
}

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" action={signUp} next={typeof next === "string" ? next : undefined} />;
}
