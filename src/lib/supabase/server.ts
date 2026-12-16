import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** extraHeaders: only for the passkey approval token (server to database, never seen by the browser). */
export async function createClient(extraHeaders?: Record<string, string>) {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      ...(extraHeaders ? { global: { headers: extraHeaders } } : {}),
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component; the proxy refreshes sessions.
          }
        },
      },
    },
  );
}
