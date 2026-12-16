"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";
import { passkeyApprovedClient } from "@/lib/passkey";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";

/** A 4-6 digit PIN, or the Face ID / fingerprint answer from the browser. */
export type Approval = string | { passkey: AuthenticationResponseJSON };

export type ActionResult = { ok: boolean; status?: string; error?: string };

type Rpc = { ok: boolean; status?: string; error?: string; remaining?: number; locked_until?: string };

function result(data: unknown, error: unknown): ActionResult {
  if (error || !data) return { ok: false, error: errorMessage(null) };
  const r = data as Rpc;
  if (r.ok) return { ok: true, status: r.status };
  let msg = errorMessage(r.error);
  if (r.error === "wrong_pin" && typeof r.remaining === "number") {
    msg = `الرقم السري غير صحيح. المحاولات المتبقية: ${r.remaining}.`;
  }
  return { ok: false, error: msg };
}

const validPin = (pin: string) => /^\d{4,6}$/.test(pin);

/** The database client and the PIN value to send: the real PIN, or 'passkey' with a signed approval header. */
async function approved(a: Approval) {
  if (typeof a === "string") return validPin(a) ? { supabase: await createClient(), pin: a } : null;
  const supabase = await passkeyApprovedClient(a.passkey);
  return supabase ? { supabase, pin: "passkey" } : null;
}
const approvalFailed = (a: Approval): ActionResult => ({
  ok: false,
  error: errorMessage(typeof a === "string" ? "pin_format" : "passkey_failed"),
});
const validId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function confirmTx(id: string, amountFils: number, approval: Approval): Promise<ActionResult> {
  if (!validId(id)) return { ok: false, error: errorMessage("not_found") };
  const ok = await approved(approval);
  if (!ok) return approvalFailed(approval);
  const { supabase, pin } = ok;
  const { data, error } = await supabase.rpc("confirm_transaction", {
    p_id: id,
    p_amount_fils: amountFils,
    p_pin: pin,
  });
  revalidatePath("/app", "layout");
  return result(data, error);
}

export async function rejectTx(id: string, reason: string, approval: Approval): Promise<ActionResult> {
  if (!validId(id)) return { ok: false, error: errorMessage("not_found") };
  const ok = await approved(approval);
  if (!ok) return approvalFailed(approval);
  const { supabase, pin } = ok;
  const { data, error } = await supabase.rpc("reject_transaction", {
    p_id: id,
    p_reason: reason.trim(),
    p_pin: pin,
  });
  revalidatePath("/app", "layout");
  return result(data, error);
}

export async function cancelTx(id: string, approval: Approval, reason = ""): Promise<ActionResult> {
  if (!validId(id)) return { ok: false, error: errorMessage("not_found") };
  const ok = await approved(approval);
  if (!ok) return approvalFailed(approval);
  const { supabase, pin } = ok;
  const { data, error } = await supabase.rpc("cancel_transaction", {
    p_id: id,
    p_pin: pin,
    p_reason: reason.trim().slice(0, 200),
  });
  revalidatePath("/app", "layout");
  return result(data, error);
}

export async function replyObjection(txId: string, objectionId: number, reply: string, approval: Approval): Promise<ActionResult> {
  if (!validId(txId) || !Number.isSafeInteger(objectionId)) return { ok: false, error: errorMessage("not_found") };
  const ok = await approved(approval);
  if (!ok) return approvalFailed(approval);
  const { supabase, pin } = ok;
  const { data, error } = await supabase.rpc("reply_objection", {
    p_objection: objectionId,
    p_reply: reply.trim(),
    p_pin: pin,
  });
  revalidatePath("/app", "layout");
  return result(data, error);
}

export async function objectTx(id: string, reason: string, approval: Approval): Promise<ActionResult> {
  if (!validId(id)) return { ok: false, error: errorMessage("not_found") };
  const ok = await approved(approval);
  if (!ok) return approvalFailed(approval);
  const { supabase, pin } = ok;
  const { data, error } = await supabase.rpc("object_transaction", {
    p_id: id,
    p_reason: reason.trim(),
    p_pin: pin,
  });
  revalidatePath("/app", "layout");
  return result(data, error);
}

/** Start a repayment on a confirmed loan; the borrower then taps «سلّمت», the lender «استلمت». */
export async function createRepayment(loanId: string, amountFils: number): Promise<ActionResult & { id?: string }> {
  if (!validId(loanId) || !Number.isSafeInteger(amountFils) || amountFils <= 0) {
    return { ok: false, error: errorMessage("amount_invalid") };
  }
  const supabase = await createClient();
  const { data: loan } = await supabase.from("transactions").select("reason").eq("id", loanId).maybeSingle();
  const reason = `سداد: ${(loan?.reason as string | undefined) ?? "سلفة"}`.slice(0, 120);
  const { data, error } = await supabase.rpc("create_transaction", {
    p_kind: "repayment",
    p_counterparty: null,
    p_i_am_payer: false,
    p_amount_fils: amountFils,
    p_reason: reason,
    p_due_date: null,
    p_parent_id: loanId,
  });
  revalidatePath("/app", "layout");
  const r = data as { ok: boolean; id?: string; error?: string; open_fils?: number } | null;
  if (error || !r) return { ok: false, error: errorMessage(null) };
  if (!r.ok) return { ok: false, error: errorMessage(r.error) };
  return { ok: true, id: r.id };
}
