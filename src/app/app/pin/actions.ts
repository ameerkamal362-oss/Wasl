"use server";

import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";

export type PinResult = { ok: boolean; error?: string };

export async function savePin(pin: string, confirm: string): Promise<PinResult> {
  if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: errorMessage("pin_format") };
  if (pin !== confirm) return { ok: false, error: errorMessage("pin_mismatch") };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_pin", { p_new_pin: pin });
  if (error) return { ok: false, error: errorMessage(null) };
  const res = data as { ok: boolean; error?: string };
  return res.ok ? { ok: true } : { ok: false, error: errorMessage(res.error) };
}
