"use client";

import { useSyncExternalStore } from "react";

/** Remembers, on this browser only, which Face ID / fingerprint key was turned on here. */
const KEY = "wasl-passkey-device";

export function devicePasskeyId(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const hasDevicePasskey = () => Boolean(devicePasskeyId());

export function setDevicePasskey(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVT));
  } catch {}
}

const EVT = "wasl-passkey-device";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVT, cb);
  };
}

/** The Face ID / fingerprint key turned on in this browser (null on the server or if none). */
export const useDevicePasskey = () => useSyncExternalStore(subscribe, devicePasskeyId, () => null);

/** Whether this browser can do passkeys at all. */
export const usePasskeySupport = () =>
  useSyncExternalStore(
    () => () => {},
    () => "PublicKeyCredential" in window,
    () => false,
  );
