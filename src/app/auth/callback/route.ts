import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

// Email confirmation and Google sign-in land here with ?code=..., which we exchange for a session.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    // Supabase only sends a code after the email is verified. The exchange fails when the
    // link is opened in another browser or device (no PKCE verifier there): the email is
    // confirmed anyway, so ask the person to sign in here.
    return NextResponse.redirect(`${origin}/login?notice=confirmed&next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}/login?notice=link_expired`);
}
