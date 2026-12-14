export type DeclineReason = "not_me" | "wrong_amount" | "wrong_reason" | "changed_mind";

export const DECLINE_LABEL: Record<DeclineReason, string> = {
  not_me: "لا أعرف هذا الشخص",
  wrong_amount: "المبلغ غير صحيح",
  wrong_reason: "السبب غير صحيح",
  changed_mind: "عدلت عن المعاملة",
};

export const DECLINE_REASONS = Object.keys(DECLINE_LABEL) as DeclineReason[];

export const isDeclineReason = (r: string): r is DeclineReason => r in DECLINE_LABEL;

/** Short reason chips for cancelling a request before any cash moves. */
export const CANCEL_REASONS = ["المبلغ غير صحيح", "ليس الشخص الصحيح", "السبب غير صحيح", "عدلت عن المعاملة"] as const;
