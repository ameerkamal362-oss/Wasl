"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";

export type ClaimState = { error?: string } | undefined;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function claim(token: string, _prev: ClaimState): Promise<ClaimState> {
  if (!/^[0-9a-f]{32}$/.test(token)) return { error: errorMessage("claim_not_found") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_request", { p_token: token });
  if (error) return { error: errorMessage(null) };
  const res = data as { ok: boolean; transaction_id?: string; error?: string };
  if (!res.ok || !res.transaction_id) return { error: errorMessage(res.error) };
  revalidatePath("/app", "layout");
  redirect(`/app/tx/${res.transaction_id}`);
}
