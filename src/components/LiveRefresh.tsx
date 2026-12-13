"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Re-renders the page when one of my transactions changes, so the payer sees
 * "أكّد الاستلام" on their own phone the moment the receiver confirms.
 * RLS on the transactions table limits events to rows I'm part of.
 */
export function LiveRefresh({ txId }: { txId?: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        router.refresh();
        if ("vibrate" in navigator) navigator.vibrate?.(30);
      }, 150);
    };
    const channel = supabase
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

    // Fallback for networks that drop websockets: refresh when the tab comes back.
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [router, txId]);

  return null;
}
