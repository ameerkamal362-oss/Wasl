/**
 * Where to go after login / PIN setup. Only in-app paths and transaction QR
 * links; never another site ("//evil.com", "https://...").
 */
export function safeNext(next: string | null | undefined, fallback = "/app") {
  if (!next) return fallback;
  if (/^\/c\/[0-9a-f]{32}$/.test(next)) return next;
  return /^\/app(\/[\w\-/]*)?(\?[\w=&\-%.]*)?$/.test(next) ? next : fallback;
}
