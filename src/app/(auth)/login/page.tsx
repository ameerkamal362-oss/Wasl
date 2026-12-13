import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "دخول" };

export default function LoginPage() {
  return <AuthForm mode="login" action={signIn} />;
}
