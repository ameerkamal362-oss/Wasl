import { EN } from "./en";

export type Lang = "ar" | "en";
export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

export const LANG_COOKIE = "wasl-lang";

export const isLang = (v: unknown): v is Lang => v === "ar" || v === "en";

/** Arabic is the source text and the key; English comes from the dictionary. */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  let out = lang === "en" ? (EN[text] ?? text) : text;
  // Names and reasons can be Arabic inside English text (or the reverse): isolate them so
  // the bidi algorithm can't reorder the words around them (U+2068 FSI ... U+2069 PDI).
  if (vars)
    for (const [k, v] of Object.entries(vars))
      out = out.replaceAll(`{${k}}`, typeof v === "string" && v ? `\u2068${v}\u2069` : String(v));
  return out;
}

export const makeT = (lang: Lang): T => (text, vars) => translate(lang, text, vars);

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");
