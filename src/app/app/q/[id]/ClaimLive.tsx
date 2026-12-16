"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n/client";

/** Countdown + jumps to the transaction the moment someone scans the code. */
export function ClaimLive({ id, expiresAt, live }: { id: string; expiresAt: string; live: boolean }) {
  const router = useRouter();
  const tr = useT();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!live) return;
    const end = new Date(expiresAt).getTime();
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) router.refresh();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt, live, router]);

  useEffect(() => {
    if (!live) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`claim-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "claim_requests", filter: `id=eq.${id}` },
        () => {
          if ("vibrate" in navigator) navigator.vibrate?.(40);
          router.refresh();
        },
      )
      .subscribe();
    // Fallback if the socket is blocked: check every 4 seconds.
    const poll = setInterval(() => router.refresh(), 4000);
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [id, live, router]);

  if (!live) return null;
  const m = Math.floor((left ?? 0) / 60);
  const s = String((left ?? 0) % 60).padStart(2, "0");
  return (
    <p className="flex items-center gap-2 text-sm text-muted" role="timer" aria-live="off">
      <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
      {tr("بانتظار مسح الرمز · المتبقي")} <span dir="ltr">{left === null ? "--:--" : `${m}:${s}`}</span>
    </p>
  );
}
