"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";
import { safeNext } from "@/lib/safe-next";

export type FormState = { error?: string; values?: Record<string, string> };

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const fullName = field(form, "full_name");
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const values = { full_name: fullName, email };

  if (fullName.length < 2 || fullName.length > 60) return { error: "أدخل اسمك (من حرفين إلى 60 حرفاً).", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: errorMessage("email_address_invalid"), values };
  if (password.length < 8) return { error: errorMessage("weak_password"), values };

  const origin = (await headers()).get("origin") ?? "";
  const next = safeNext(field(form, "next"));
  const pinPath = next === "/app" ? "/app/pin" : `/app/pin?next=${encodeURIComponent(next)}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(pinPath)}`,
    },
  });
  if (error) return { error: errorMessage(error.code), values };
  // Supabase hides existing emails behind an empty identities list.
  if (data.user && data.user.identities?.length === 0) {
    return { error: errorMessage("user_already_exists"), values };
  }
  if (data.session) redirect(pinPath);
  redirect(`/check-email?email=${encodeURIComponent(email)}`);
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const values = { email };
  if (!email || !password) return { error: "أدخل البريد الإلكتروني وكلمة المرور.", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: errorMessage(error.code), values };
  redirect(safeNext(field(form, "next")));
}

/** Only same-site paths inside the app, never "//evil.com". */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
