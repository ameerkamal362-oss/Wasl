import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, makeT, type Lang } from "./core";

export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "ar";
});

export async function getT() {
  return makeT(await getLang());
}
