/** Money helpers. Amounts are stored as integer fils (1 KD = 1000 fils). */

export const MAX_FILS = 100_000_000; // 100,000 KD

export function formatKD(fils: number): string {
  const kd = Math.floor(Math.abs(fils) / 1000);
  const rest = Math.abs(fils) % 1000;
  const sign = fils < 0 ? "-" : "";
  return `${sign}${kd.toLocaleString("en-US")}.${String(rest).padStart(3, "0")}`;
}

/** "20", "20.5", "20.500", "1,250.250" -> fils. Returns null when invalid. */
export function parseKD(input: string): number | null {
  const s = input
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[٫]/g, ".")
    .replace(/[,\s،]/g, "")
    .trim();
  if (!/^\d{1,6}(\.\d{0,3})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const fils = Number(whole) * 1000 + Number(frac.padEnd(3, "0"));
  if (!Number.isSafeInteger(fils) || fils <= 0 || fils > MAX_FILS) return null;
  return fils;
}

// ------------------------------------------------------------ Arabic words
// Counted noun is masculine (دينار / فلس), so 3-10 take the feminine form.
const ONES = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const TEENS = [
  "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر",
  "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر",
];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = [
  "", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة",
];

function below100(n: number): string {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const o = n % 10;
  const t = TENS[Math.floor(n / 10)];
  return o ? `${ONES[o]} و${t}` : t;
}

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts = [];
  if (h) parts.push(HUNDREDS[h]);
  if (r) parts.push(below100(r));
  return parts.join(" و");
}

function thousands(t: number): string {
  if (t === 1) return "ألف";
  if (t === 2) return "ألفان";
  if (t >= 3 && t <= 10) return `${below100(t)} آلاف`;
  return `${below1000(t)} ألفاً`;
}

function numberWords(n: number): string {
  if (n === 0) return "صفر";
  const t = Math.floor(n / 1000);
  const r = n % 1000;
  const parts = [];
  if (t) parts.push(thousands(t));
  if (r) parts.push(below1000(r));
  return parts.join(" و");
}

/** Arabic counted-noun form for n. */
function counted(n: number, one: string, two: string, few: string, many: string, hundred: string) {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${numberWords(n)} ${few}`;
  if (r >= 11 && r <= 99) return `${numberWords(n)} ${many}`;
  return `${numberWords(n)} ${hundred}`;
}

// ------------------------------------------------------------ English words
const EN_ONES = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function enBelow1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${EN_ONES[h]} hundred`);
  if (r) parts.push(r < 20 ? EN_ONES[r] : EN_TENS[Math.floor(r / 10)] + (r % 10 ? `-${EN_ONES[r % 10]}` : ""));
  return parts.join(" ");
}

function enWords(n: number): string {
  if (n === 0) return "zero";
  const t = Math.floor(n / 1000);
  const r = n % 1000;
  return [t ? `${enBelow1000(t)} thousand` : "", r ? enBelow1000(r) : ""].filter(Boolean).join(" ");
}

function amountWordsEn(fils: number): string {
  const kd = Math.floor(fils / 1000);
  const f = fils % 1000;
  const parts: string[] = [];
  if (kd) parts.push(`${enWords(kd)} Kuwaiti ${kd === 1 ? "dinar" : "dinars"}`);
  if (f) parts.push(`${enWords(f)} fils`);
  const out = parts.join(" and ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** 20000 -> "عشرون ديناراً", 250500 -> "مئتان وخمسون ديناراً وخمسمئة فلس". */
export function amountWords(fils: number, lang: "ar" | "en" = "ar"): string {
  if (lang === "en") return amountWordsEn(fils);
  const kd = Math.floor(fils / 1000);
  const f = fils % 1000;
  const parts: string[] = [];
  if (kd) {
    parts.push(counted(kd, "دينار واحد", "ديناران", "دنانير", "ديناراً", "دينار"));
  }
  if (f) {
    parts.push(counted(f, "فلس واحد", "فلسان", "فلوس", "فلساً", "فلس"));
  }
  return parts.join(" و");
}
