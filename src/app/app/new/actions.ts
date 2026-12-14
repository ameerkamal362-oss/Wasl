"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";
import { parseKD } from "@/lib/money";

export type PersonResult =
  | { found: true; id: string; full_name: string; email: string | null; member_since: string; dealt_before: boolean }
  | { found: false; error: string };

export async function lookupPerson(email: string): Promise<PersonResult> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { found: false, error: "أدخل بريداً إلكترونياً صحيحاً." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("lookup_person", { p_email: clean });
  if (error) return { found: false, error: errorMessage(null) };
  const res = data as PersonResult | { found: false };
  if (!res.found) {
    return {
      found: false,
      error: "لا يوجد حساب في وصل بهذا البريد. اطلب منه إنشاء حساب مجاني ثم حاول مجدداً.",
    };
  }
  return res;
}

export async function lookupByCode(code: string): Promise<PersonResult> {
  if (!/^[0-9a-f]{12}$/.test(code)) return { found: false, error: "الرمز غير صحيح." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("lookup_by_code", { p_code: code });
  if (error) return { found: false, error: errorMessage(null) };
  const res = data as PersonResult | { found: false };
  if (!res.found) return { found: false, error: "لم نعثر على صاحب هذا الرمز، أو أنه رمزك أنت." };
  return res;
}

export type CreateState = { error?: string } | undefined;

export async function createTx(_prev: CreateState, form: FormData): Promise<CreateState> {
  const kind = form.get("kind");
  const direction = form.get("direction");
  const counterparty = String(form.get("counterparty") ?? "");
  const amount = parseKD(String(form.get("amount") ?? ""));
  const reason = String(form.get("reason") ?? "").trim();
  const due = String(form.get("due_date") ?? "") || null;

  const mode = form.get("mode") === "direct" ? "direct" : "qr";

  if (kind !== "cash" && kind !== "loan") return { error: errorMessage(null) };
  if (mode === "direct" && !counterparty) return { error: "اختر الشخص أولاً." };
  if (!amount) return { error: "أدخل مبلغاً صحيحاً (مثال: 20 أو 12.500)." };
  if (reason.length < 2) return { error: errorMessage("reason_invalid") };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "التاريخ غير صحيح." };

  const supabase = await createClient();

  if (mode === "qr") {
    const { data, error } = await supabase.rpc("create_claim", {
      p_kind: kind,
      p_creator_pays: direction === "pay",
      p_amount_fils: amount,
      p_reason: reason,
      p_due_date: kind === "loan" ? due : null,
    });
    if (error) return { error: errorMessage(null) };
    const res = data as { ok: boolean; id?: string; error?: string };
    if (!res.ok || !res.id) return { error: errorMessage(res.error) };
    redirect(`/app/q/${res.id}`);
  }

  const { data, error } = await supabase.rpc("create_transaction", {
    p_kind: kind,
    p_counterparty: counterparty,
    p_i_am_payer: direction === "pay",
    p_amount_fils: amount,
    p_reason: reason,
    p_due_date: kind === "loan" ? due : null,
  });
  if (error) return { error: errorMessage(null) };
  const res = data as { ok: boolean; id?: string; error?: string };
  if (!res.ok || !res.id) return { error: errorMessage(res.error) };

  revalidatePath("/app", "layout");
  redirect(`/app/tx/${res.id}`);
}
