"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const validId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function cancelClaim(id: string) {
  if (!validId(id)) return;
  const supabase = await createClient();
  await supabase.rpc("cancel_claim", { p_id: id });
  redirect(`/app/q/${id}`);
}

/** Same amount and reason, fresh single-use code. */
export async function renewClaim(id: string) {
  if (!validId(id)) return;
  const supabase = await createClient();
  const { data: old } = await supabase
    .from("claim_requests")
    .select("kind, creator_pays, amount_fils, reason, due_date")
    .eq("id", id)
    .maybeSingle();
  if (!old) redirect("/app/new");
  const { data } = await supabase.rpc("create_claim", {
    p_kind: old.kind,
    p_creator_pays: old.creator_pays,
    p_amount_fils: old.amount_fils,
    p_reason: old.reason,
    p_due_date: old.due_date,
  });
  const res = data as { ok: boolean; id?: string } | null;
  redirect(res?.ok && res.id ? `/app/q/${res.id}` : "/app/new");
}
