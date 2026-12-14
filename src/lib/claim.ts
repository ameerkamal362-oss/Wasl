export type DeclineReason = "not_me" | "wrong_amount" | "wrong_reason" | "changed_mind";

export const DECLINE_LABEL: Record<DeclineReason, string> = {
  not_me: "مش أنا، ما بعرفه",
  wrong_amount: "المبلغ غلط",
  wrong_reason: "السبب غلط",
  changed_mind: "غيّرت رأيي",
};

export const DECLINE_REASONS = Object.keys(DECLINE_LABEL) as DeclineReason[];

export const isDeclineReason = (r: string): r is DeclineReason => r in DECLINE_LABEL;

/** Short reason chips for cancelling a request before any cash moves. */
export const CANCEL_REASONS = ["المبلغ غلط", "مش الشخص الصح", "السبب غلط", "غيّرت رأيي"] as const;
