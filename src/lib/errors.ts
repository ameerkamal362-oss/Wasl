/** Arabic messages for Supabase auth errors and Wasl API error codes. */
const messages: Record<string, string> = {
  // auth
  invalid_credentials: "الإيميل أو كلمة السر غلط.",
  email_not_confirmed: "لازم تأكد إيميلك أول. شوف الرسالة اللي وصلتك.",
  user_already_exists: "في حساب بهالإيميل. جرّب تسجّل دخول.",
  email_exists: "في حساب بهالإيميل. جرّب تسجّل دخول.",
  weak_password: "كلمة السر ضعيفة. استعمل 8 أحرف على الأقل، فيها أرقام وحروف.",
  over_email_send_rate_limit: "انبعتت رسائل كثير. استنى شوي وجرّب مرة ثانية.",
  over_request_rate_limit: "محاولات كثير. استنى شوي وجرّب مرة ثانية.",
  email_address_invalid: "الإيميل مش صحيح.",
  validation_failed: "تأكد من البيانات وجرّب مرة ثانية.",
  // Wasl API
  not_signed_in: "لازم تسجّل دخول.",
  no_pin: "لازم تعمل رقمك السري أول.",
  pin_format: "الرقم السري لازم يكون من 4 لـ 6 أرقام.",
  pin_weak: "الرقم سهل كثير. ابعد عن 1234 و0000 والأرقام المتسلسلة.",
  pin_mismatch: "الرقمين مش متطابقين. جرّب مرة ثانية.",
  wrong_pin: "الرقم السري غلط.",
  locked: "انقفل التأكيد بعد 5 محاولات غلط. جرّب بعد 15 دقيقة.",
  amount_invalid: "المبلغ مش صحيح.",
  reason_invalid: "اكتب سبب واضح (حرفين على الأقل).",
  daily_limit: "وصلت الحد اليومي للطلبات. جرّب بكرة.",
  counterparty_invalid: "ما لقينا هالشخص.",
  pending_exists: "في طلب مفتوح بينك وبين هالشخص. خلّصه أو ألغيه أول.",
  not_found: "ما لقينا هالمعاملة.",
  changed: "المعاملة تغيّرت. راجع التفاصيل الجديدة قبل ما تأكد.",
  waiting_payer: "استنى الدافع يكبس «سلّمت» أول.",
  invalid_state: "ما بتقدر تعمل هالخطوة هلأ.",
  amount_exceeds_remaining: "المبلغ أكبر من المتبقي بالسلفة.",
  loan_not_found: "ما لقينا السلفة.",
  loan_not_confirmed: "السلفة لسا ما تأكدت.",
  objection_closed: "فترة الاعتراض (ساعة وحدة) خلصت. الوصل صار نهائي.",
  already_objected: "اعترضت على هالوصل قبل.",
  already_replied: "رديت على هالاعتراض قبل.",
  own_objection: "ما بتقدر ترد على اعتراضك.",
  claim_not_found: "هالكود مش موجود. اطلب من صاحبك يعرض الكود مرة ثانية.",
  own_claim: "هاد الكود إنت عملته. خلّي الطرف الثاني يصوّره.",
  claim_taken: "حدا ثاني صوّر هالكود قبلك. اطلب كود جديد.",
  claim_cancelled: "هالكود انلغى. اطلب كود جديد.",
  guest_cannot_create: "حساب الضيف بيقدر يأكد ويرفض بس. ضيف إيميلك من «حسابي» عشان تعمل معاملات.",
  claim_expired: "الكود خلص وقته (3 دقايق). اطلب كود جديد.",
};

export function errorMessage(code?: string | null, fallback = "صار خطأ. جرّب مرة ثانية.") {
  return (code && messages[code]) || fallback;
}
