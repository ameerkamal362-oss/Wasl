import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string;
  publicCode: string;
  isGuest: boolean;
};

/** Data access layer: verified user for this request, or redirect to /login. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, public_code, is_guest")
    .eq("id", userId)
    .single();
  if (!profile) redirect("/login");

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    publicCode: profile.public_code,
    isGuest: Boolean(profile.is_guest),
  };
});

export type PinStatus = { has_pin: boolean; locked_until?: string | null; remaining?: number };

export const getPinStatus = cache(async (): Promise<PinStatus> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("pin_status");
  return (data as PinStatus) ?? { has_pin: false };
});
