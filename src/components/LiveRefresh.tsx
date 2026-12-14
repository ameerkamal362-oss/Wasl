"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Re-renders the page when one of my transactions changes, so the receiver
 * sees «استلمت» the moment the payer taps «سلّمت», without a manual refresh.
 * RLS on the transactions table limits events to rows I'm part of, which is
 * why the socket must carry my session token before it joins.
 *
 * `poll` (ms) adds a light refresh while the page is visible, for networks
 * that drop websockets. Use it only while waiting on the other side.
 */
export function LiveRefresh({ txId, poll }: { txId?: string; poll?: number }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let closed = false;

    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        router.refresh();
        if ("vibrate" in navigator) navigator.vibrate?.(30);
      }, 150);
    };

    (async () => {
      await supabase.realtime.setAuth();
      if (closed) return;
      channel = supabase
        .channel(txId ? `tx-${txId}` : "my-tx")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "transactions",
            ...(txId ? { filter: `id=eq.${txId}` } : {}),
          },
          refresh,
        )
        .subscribe();
    })();

    const visible = () => document.visibilityState === "visible";
    const onVisible = () => visible() && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    const poller = poll ? setInterval(() => visible() && router.refresh(), poll) : undefined;

    return () => {
      closed = true;
      clearTimeout(timer);
      clearInterval(poller);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, txId, poll]);

  return null;
}
