"use server";

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/errors";
import { passkeysEnabled, relyingParty, saveChallenge, takeChallenge } from "@/lib/passkey";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

/** Step 1 of turning on Face ID / fingerprint on this device. */
export async function passkeyRegisterOptions(): Promise<Result<PublicKeyCredentialCreationOptionsJSON>> {
  if (!passkeysEnabled()) return { ok: false, error: errorMessage("passkey_off") };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: errorMessage("not_signed_in") };
  if (user.is_anonymous) return { ok: false, error: errorMessage("guest_cannot_create") };
  const { data: mine } = await supabase.from("passkeys").select("id, transports");
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const { rpID } = await relyingParty();
  const options = await generateRegistrationOptions({
    rpName: "Wasl",
    rpID,
    userName: user.email ?? user.id,
    userDisplayName: (profile?.full_name as string | undefined) ?? "",
    userID: isoBase64URL.toBuffer(isoBase64URL.fromUTF8String(user.id)),
    attestationType: "none",
    excludeCredentials: (mine ?? []).map((k) => ({ id: k.id as string, transports: (k.transports as string[]) ?? [] })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "required", authenticatorAttachment: "platform" },
  });
  await saveChallenge("reg", options.challenge);
  return { ok: true, data: options };
}

/** Step 2: check what the phone returned, then save it with the user's PIN. */
export async function passkeyRegisterVerify(response: RegistrationResponseJSON, pin: string, deviceName: string): Promise<Result> {
  if (!passkeysEnabled()) return { ok: false, error: errorMessage("passkey_off") };
  if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: errorMessage("pin_format") };
  const challenge = await takeChallenge("reg");
  if (!challenge) return { ok: false, error: errorMessage("passkey_failed") };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: errorMessage("not_signed_in") };
  const { rpID, origin } = await relyingParty();
  let info;
  try {
    const v = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!v.verified || !v.registrationInfo) return { ok: false, error: errorMessage("passkey_failed") };
    info = v.registrationInfo;
  } catch {
    return { ok: false, error: errorMessage("passkey_failed") };
  }
  const { data, error } = await supabase.rpc("passkey_add", {
    p_id: info.credential.id,
    p_public_key: isoBase64URL.fromBuffer(info.credential.publicKey),
    p_transports: info.credential.transports ?? [],
    p_name: deviceName.slice(0, 60),
    p_pin: pin,
  });
  const r = data as { ok: boolean; error?: string; remaining?: number } | null;
  if (error || !r) return { ok: false, error: errorMessage(null) };
  if (!r.ok) {
    if (r.error === "wrong_pin" && typeof r.remaining === "number") {
      return { ok: false, error: `الرقم السري غير صحيح. المحاولات المتبقية: ${r.remaining}.` };
    }
    return { ok: false, error: errorMessage(r.error) };
  }
  revalidatePath("/app", "layout");
  return { ok: true };
}

/** Before an approval: ask this device for Face ID / fingerprint. */
export async function passkeyAuthOptions(): Promise<Result<PublicKeyCredentialRequestOptionsJSON>> {
  if (!passkeysEnabled()) return { ok: false, error: errorMessage("passkey_off") };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, error: errorMessage("not_signed_in") };
  const { data: mine } = await supabase.from("passkeys").select("id, transports");
  if (!mine?.length) return { ok: false, error: errorMessage("passkey_none") };
  const { rpID } = await relyingParty();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
    allowCredentials: mine.map((k) => ({ id: k.id as string, transports: (k.transports as never[]) ?? [] })),
  });
  await saveChallenge("auth", options.challenge);
  return { ok: true, data: options };
}

export async function removePasskey(id: string): Promise<Result> {
  const { supabase } = await currentUser();
  const { error } = await supabase.rpc("passkey_remove", { p_id: id });
  revalidatePath("/app/account");
  return error ? { ok: false, error: errorMessage(null) } : { ok: true };
}
