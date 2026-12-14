import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type TxKind = "cash" | "loan" | "repayment";
export type TxStatus = "pending" | "confirmed" | "rejected" | "disputed" | "cancelled";
export type Person = { id: string; full_name: string; email: string | null };

export type Tx = {
  id: string;
  receipt_seq: number;
  kind: TxKind;
  parent_id: string | null;
  payer_id: string;
  receiver_id: string;
  created_by: string;
  amount_fils: number;
  reason: string;
  due_date: string | null;
  status: TxStatus;
  payer_confirmed_at: string | null;
  receiver_confirmed_at: string | null;
  confirmed_at: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  verify_code: string;
  created_at: string;
  payer: Person;
  receiver: Person;
};

export type TxEvent = {
  id: number;
  actor_id: string;
  event: string;
  note: string | null;
  created_at: string;
};

export type ObjectionReply = { objection_id: number; user_id: string; reply: string; created_at: string };
export type Objection = {
  id: number;
  user_id: string;
  reason: string;
  created_at: string;
  reply: ObjectionReply | null;
};
export type TrustStats = { confirmed: number; objections: number };

/** Receipts this person confirmed and objections they made; null if not visible to me. */
export async function getTrustStats(userId: string): Promise<TrustStats | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("trust_stats", { p_user: userId });
  return (data as TrustStats | null) ?? null;
}

const SELECT =
  "*, payer:profiles!transactions_payer_id_fkey(id, full_name, email), receiver:profiles!transactions_receiver_id_fkey(id, full_name, email)";

/** What the signed-in user should do next on this transaction, if anything. */
export type MyTurn =
  | "payer_hand_over" // I pay and haven't tapped "سلّمت"
  | "receiver_confirm" // payer tapped "سلّمت", I receive
  | "dispute_receiver" // disputed: I can still confirm
  | "dispute_payer" // disputed: I can say "استرجعت المبلغ"
  | null;

export function myTurn(tx: Tx, me: string): MyTurn {
  const iPay = tx.payer_id === me;
  if (tx.status === "pending") {
    if (iPay && !tx.payer_confirmed_at) return "payer_hand_over";
    if (!iPay && tx.payer_confirmed_at) return "receiver_confirm";
  }
  if (tx.status === "disputed") return iPay ? "dispute_payer" : "dispute_receiver";
  return null;
}

export const counterpart = (tx: Tx, me: string): Person =>
  tx.payer_id === me ? tx.receiver : tx.payer;

export const listMyTx = cache(async (limit = 200): Promise<Tx[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Tx[];
});

export const getTx = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [tx, events, objections] = await Promise.all([
    supabase.from("transactions").select(SELECT).eq("id", id).maybeSingle(),
    supabase
      .from("transaction_events")
      .select("id, actor_id, event, note, created_at")
      .eq("transaction_id", id)
      .order("created_at"),
    supabase
      .from("objections")
      .select("id, user_id, reason, created_at")
      .eq("transaction_id", id)
      .order("created_at"),
  ]);
  if (!tx.data) return null;
  const rows = (objections.data ?? []) as Omit<Objection, "reply">[];
  let replies: ObjectionReply[] = [];
  if (rows.length) {
    const { data } = await supabase
      .from("objection_replies")
      .select("objection_id, user_id, reply, created_at")
      .in("objection_id", rows.map((o) => o.id));
    replies = (data ?? []) as ObjectionReply[];
  }
  return {
    tx: tx.data as unknown as Tx,
    events: (events.data ?? []) as TxEvent[],
    objections: rows.map((o) => ({ ...o, reply: replies.find((r) => r.objection_id === o.id) ?? null })),
  };
});

export type Balance = { owedToMe: number; iOwe: number };

/**
 * Loan balances from confirmed loans minus confirmed repayments.
 * Cash payments are settled on the spot, so they don't count here.
 */
export function balances(txs: Tx[], me: string): Balance & { perPerson: Map<string, number> } {
  const perPerson = new Map<string, number>(); // + they owe me, - I owe them
  const repaid = new Map<string, number>();
  for (const t of txs) {
    if (t.kind === "repayment" && t.status === "confirmed" && t.parent_id) {
      repaid.set(t.parent_id, (repaid.get(t.parent_id) ?? 0) + t.amount_fils);
    }
  }
  let owedToMe = 0;
  let iOwe = 0;
  for (const t of txs) {
    if (t.kind !== "loan" || t.status !== "confirmed") continue;
    const open = t.amount_fils - (repaid.get(t.id) ?? 0);
    if (open <= 0) continue;
    const other = counterpart(t, me).id;
    if (t.payer_id === me) {
      owedToMe += open;
      perPerson.set(other, (perPerson.get(other) ?? 0) + open);
    } else {
      iOwe += open;
      perPerson.set(other, (perPerson.get(other) ?? 0) - open);
    }
  }
  return { owedToMe, iOwe, perPerson };
}

// ------------------------------------------------------------ loans

/** Today's date in Kuwait as YYYY-MM-DD, to compare with due dates. */
export function kuwaitToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuwait" }).format(new Date());
}

export type LoanSummary = {
  loan: Tx;
  repaid: number;
  open: number;
  /** A repayment waiting for سلّمت/استلمت, if any. */
  pending: Tx | null;
  overdue: boolean;
  iLent: boolean;
  other: Person;
};

function summarize(loan: Tx, repayments: Tx[], me: string, today: string): LoanSummary {
  const mine = repayments.filter((r) => r.parent_id === loan.id);
  const repaid = mine.filter((r) => r.status === "confirmed").reduce((s, r) => s + r.amount_fils, 0);
  const open = Math.max(0, loan.amount_fils - repaid);
  return {
    loan,
    repaid,
    open,
    pending: mine.find((r) => r.status === "pending" || r.status === "disputed") ?? null,
    overdue: open > 0 && !!loan.due_date && loan.due_date < today,
    iLent: loan.payer_id === me,
    other: counterpart(loan, me),
  };
}

/** My confirmed loans with what's left: overdue first, then nearest due date. */
export function loanSummaries(txs: Tx[], me: string): LoanSummary[] {
  const today = kuwaitToday();
  const repayments = txs.filter((t) => t.kind === "repayment");
  return txs
    .filter((t) => t.kind === "loan" && t.status === "confirmed")
    .map((l) => summarize(l, repayments, me, today))
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      return (a.loan.due_date ?? "9999") < (b.loan.due_date ?? "9999") ? -1 : 1;
    });
}

/** One loan with all its repayments, oldest first. */
export const getLoan = cache(async (loanId: string, me: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(loanId)) return null;
  const supabase = await createClient();
  const [loan, reps] = await Promise.all([
    supabase.from("transactions").select(SELECT).eq("id", loanId).eq("kind", "loan").maybeSingle(),
    supabase.from("transactions").select(SELECT).eq("parent_id", loanId).order("created_at"),
  ]);
  if (!loan.data) return null;
  const repayments = (reps.data ?? []) as unknown as Tx[];
  return { summary: summarize(loan.data as unknown as Tx, repayments, me, kuwaitToday()), repayments };
});
