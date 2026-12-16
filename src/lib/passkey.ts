import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { createClient } from "@/lib/supabase/server";

/** Face ID / fingerprint works only once PASSKEY_SECRET is set on the server (same value as the database vault). */
export const passkeysEnabled = () => Boolean(process.env.PASSKEY_SECRET);

const COOKIE = "wasl-pk";

/** The site name the passkey is tied to (the domain) and the exact origin the browser reports. */
export async function relyingParty() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")).split(",")[0].trim();
  return { rpID: host.split(":")[0], origin: `${proto}://${host}` };
}

/** Keep the one-time challenge in a short-lived, script-proof cookie. */
export async function saveChallenge(kind: "reg" | "auth", challenge: string) {
  (await cookies()).set(COOKIE, `${kind}.${challenge}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 180,
  });
}

/** Read and forget the challenge, so each one is used once. */
export async function takeChallenge(kind: "reg" | "auth") {
  const store = await cookies();
  const v = store.get(COOKIE)?.value ?? "";
  store.delete(COOKIE);
  const [k, c] = v.split(".");
  return k === kind && c ? c : null;
}

/**
 * Short-lived proof for the database that this user just passed Face ID /
 * fingerprint. It goes server to database in a header and never reaches the browser.
 */
export function approvalToken(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + 60;
  const nonce = randomBytes(12).toString("base64url");
  const body = `${userId}.${exp}.${nonce}`;
  const mac = createHmac("sha256", process.env.PASSKEY_SECRET!).update(body).digest("hex");
  return `${body}.${mac}`;
}

/**
 * Used by the transaction actions: checks the Face ID / fingerprint answer and,
 * if it is valid, returns a database client that carries the approval token.
 */
export async function passkeyApprovedClient(response: AuthenticationResponseJSON) {
  if (!passkeysEnabled()) return null;
  const challenge = await takeChallenge("auth");
  if (!challenge) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return null;
  const { data: row } = await supabase
    .from("passkeys")
    .select("id, public_key, counter, transports")
    .eq("id", response.id)
    .maybeSingle();
  if (!row) return null;
  const { rpID, origin } = await relyingParty();
  try {
    const v = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: row.id as string,
        publicKey: isoBase64URL.toBuffer(row.public_key as string),
        counter: Number(row.counter) || 0,
        transports: (row.transports as never[]) ?? [],
      },
    });
    if (!v.verified) return null;
    await supabase.rpc("passkey_touch", { p_id: row.id, p_counter: v.authenticationInfo.newCounter });
  } catch {
    return null;
  }
  return createClient({ "x-wasl-passkey": approvalToken(user.id) });
}

