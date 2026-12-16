"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { passkeyRegisterOptions, passkeyRegisterVerify, removePasskey } from "@/app/app/passkey/actions";
import { devicePasskeyId, setDevicePasskey, useDevicePasskey } from "@/lib/passkey-device";
import { PinPad } from "@/components/PinPad";
import { FaceIcon } from "@/components/PasskeyButton";
import { useLang, useT } from "@/lib/i18n/client";

export type PasskeyRow = { id: string; device_name: string | null; created_at: string; last_used_at: string | null };

function guessDevice() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Device";
}

/** «حسابي» section: turn Face ID / fingerprint on for this device, see and remove devices. */
export function PasskeySettings({ keys }: { keys: PasskeyRow[] }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();

  const local = useDevicePasskey();
  const here = local && keys.some((k) => k.id === local) ? local : null;

  useEffect(() => {
    // On opening the page (fresh list from the server): forget a key that was
    // removed from another device. Only once, so a key added just now is kept
    // while the list refreshes.
    const id = devicePasskeyId();
    if (id && !keys.some((k) => k.id === id)) setDevicePasskey(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const check =
      "PublicKeyCredential" in window && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable
        ? PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        : Promise.resolve(false);
    check.then(setSupported).catch(() => setSupported(false));
  }, []);

  function enable() {
    setError(null);
    start(async () => {
      const opts = await passkeyRegisterOptions();
      if (!opts.ok || !opts.data) return setError(opts.ok ? t("تعذّر التفعيل. حاول مرة أخرى.") : t(opts.error));
      let response;
      try {
        response = await startRegistration({ optionsJSON: opts.data });
      } catch (e) {
        const name = (e as { name?: string })?.name;
        return setError(
          name === "InvalidStateError"
            ? t("البصمة أو Face ID مفعّلة على هذا الجهاز مسبقاً.")
            : t("لم يكتمل التفعيل. حاول مرة أخرى."),
        );
      }
      const res = await passkeyRegisterVerify(response, pin, guessDevice());
      if (!res.ok) {
        setPin("");
        return setError(t(res.error));
      }
      setDevicePasskey(response.id);
      setAsking(false);
      setPin("");
      setOk(true);
      router.refresh();
    });
  }

  function remove(id: string) {
    setError(null);
    start(async () => {
      const res = await removePasskey(id);
      if (!res.ok) return setError(t(res.error));
      if (id === here) setDevicePasskey(null);
      router.refresh();
    });
  }

  const fmt = (d: string) => new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "ar-KW", { day: "numeric", month: "short", year: "numeric" });

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line p-4" aria-labelledby="pk-title">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
          <FaceIcon />
        </span>
        <span className="flex flex-col gap-1">
          <b id="pk-title">{t("التأكيد بالبصمة أو Face ID")}</b>
          <span className="text-sm leading-6 text-muted">
            {t("أكّد معاملاتك بنظرة أو لمسة بدلاً من كتابة الرقم السري. يبقى الرقم السري متاحاً دائماً كبديل.")}
          </span>
        </span>
      </div>

      {ok && (
        <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 text-sm text-ok-ink">
          {t("تم التفعيل على هذا الجهاز.")}
        </p>
      )}

      {keys.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-xl bg-surface">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">
                  {k.device_name || t("جهاز")}
                  {k.id === here && <span className="ms-2 text-xs font-normal text-brand">{t("هذا الجهاز")}</span>}
                </span>
                <span className="text-xs text-muted">
                  {t("فُعّلت")} {fmt(k.created_at)}
                  {k.last_used_at ? ` · ${t("آخر استخدام")} ${fmt(k.last_used_at)}` : ""}
                </span>
              </span>
              <button
                type="button"
                onClick={() => remove(k.id)}
                disabled={pending}
                className="h-9 shrink-0 rounded-full border border-line px-3 text-xs font-semibold text-warn-ink hover:bg-warn-bg disabled:opacity-50"
              >
                {t("إزالة")}
              </button>
            </li>
          ))}
        </ul>
      )}

      {supported === false && !here && (
        <p className="text-sm text-muted">{t("هذا الجهاز أو المتصفح لا يدعم البصمة أو Face ID.")}</p>
      )}

      {supported && !here && !asking && (
        <button
          type="button"
          onClick={() => {
            setOk(false);
            setAsking(true);
          }}
          className="h-12 rounded-2xl bg-brand font-bold text-brand-ink"
        >
          {t("فعّلها على هذا الجهاز")}
        </button>
      )}

      {asking && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm font-semibold">{t("أدخل رقمك السري للتأكيد أنك صاحب الحساب")}</p>
          <PinPad value={pin} onChange={setPin} disabled={pending} label="الرقم السري" />
          <div className="flex w-full max-w-xs gap-2">
            <button
              type="button"
              onClick={enable}
              disabled={pending || pin.length < 4}
              className="h-12 flex-1 rounded-2xl bg-brand font-bold text-brand-ink disabled:opacity-50"
            >
              {pending ? t("يرجى الانتظار...") : t("متابعة")}
            </button>
            <button
              type="button"
              onClick={() => {
                setAsking(false);
                setPin("");
                setError(null);
              }}
              className="h-12 rounded-2xl border border-line px-4 font-semibold"
            >
              {t("إلغاء")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-warn-bg px-4 py-3 text-center text-sm text-warn-ink">
          {error}
        </p>
      )}
    </section>
  );
}
