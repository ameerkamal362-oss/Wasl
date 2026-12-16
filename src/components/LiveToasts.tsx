"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DECLINE_LABEL, isDeclineReason } from "@/lib/claim";
import { useT } from "@/lib/i18n/client";

/**
 * Wherever you are in the app, when the other person does something on one of
 * your transactions (or on a QR you showed), a banner tells you who did what.
 * RLS limits the stream to rows you are part of.
 */

type Toast = { key: string; text: string; note?: string; href: string; tone: "ok" | "warn" | "info" };

const EVENT_TEXT: Record<string, { text: string; tone: Toast["tone"] }> = {
  scanned: { text: "{name} مسح الرمز", tone: "info" },
  payer_confirmed: { text: "{name} أكّد التسليم", tone: "info" },
  receiver_confirmed: { text: "{name} أكّد الاستلام ✓ وأصبح الإيصال مؤكداً", tone: "ok" },
  dispute_resolved: { text: "{name} أكّد الاستلام وحُلّ النزاع ✓", tone: "ok" },
  rejected: { text: "{name} رفض المعاملة", tone: "warn" },
  disputed: { text: "{name} رفض بعد التسليم، والمعاملة الآن متنازع عليها", tone: "warn" },
  cancelled: { text: "{name} ألغى المعاملة", tone: "warn" },
  objection: { text: "{name} اعترض على الإيصال", tone: "warn" },
  objection_reply: { text: "{name} ردّ على الاعتراض", tone: "ok" },
};

export function LiveToasts({ me }: { me: string }) {
  const router = useRouter();
  const t = useT();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const names = useRef(new Map<string, string>());

  useEffect(() => {
    const supabase = createClient();

    const nameOf = async (id: string) => {
      if (names.current.has(id)) return names.current.get(id)!;
      const { data } = await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle();
      const n = (data?.full_name as string | undefined)?.split(" ")[0] ?? tRef.current("الطرف الآخر");
      names.current.set(id, n);
      return n;
    };

    const push = (toast: Toast) => {
      setToasts((list) => [...list.filter((x) => x.key !== toast.key), toast].slice(-3));
      if ("vibrate" in navigator) navigator.vibrate?.(toast.tone === "warn" ? [60, 40, 60] : 40);
      setTimeout(() => setToasts((list) => list.filter((x) => x.key !== toast.key)), 7000);
      router.refresh();
    };

    let channel: ReturnType<typeof supabase.channel> | undefined;
    let closed = false;
    const join = () => {
    channel = supabase
      .channel(`toasts-${me}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transaction_events" },
        async ({ new: e }) => {
          const ev = e as { id: number; transaction_id: string; actor_id: string; event: string; note: string | null };
          if (ev.actor_id === me) return;
          if (ev.event === "created") {
            // Repayments are started from the loan page, so tell the other side right away.
            const { data: t } = await supabase
              .from("transactions")
              .select("kind, amount_fils")
              .eq("id", ev.transaction_id)
              .maybeSingle();
            if (t?.kind !== "repayment") return;
            const kd = (Number(t.amount_fils) / 1000).toFixed(3);
            push({
              key: `e${ev.id}`,
              text: tRef.current("{name} أرسل طلب دفعة سداد بقيمة {kd} د.ك", { name: await nameOf(ev.actor_id), kd }),
              href: `/app/tx/${ev.transaction_id}`,
              tone: "info",
            });
            return;
          }
          const what = EVENT_TEXT[ev.event];
          if (!what) return;
          push({
            key: `e${ev.id}`,
            text: tRef.current(what.text, { name: await nameOf(ev.actor_id) }),
            note: ev.note ?? undefined,
            href: `/app/tx/${ev.transaction_id}`,
            tone: what.tone,
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "claim_requests", filter: `creator_id=eq.${me}` },
        async ({ new: c, old: o }) => {
          const row = c as { id: string; declined_by: string | null; decline_reason: string | null; viewed_by: string | null };
          const before = o as { declined_by?: string | null; viewed_by?: string | null };
          if (row.declined_by && !before.declined_by) {
            // Not a counterparty yet, so the name comes from the claim itself.
            const { data } = await supabase.rpc("claim_watch", { p_id: row.id });
            const who = (data as { viewer?: { full_name?: string } } | null)?.viewer?.full_name?.split(" ")[0];
            push({
              key: `d${row.id}`,
              text: tRef.current("{name} رفض الرمز", { name: who ?? tRef.current("الطرف الآخر") }),
              note: row.decline_reason && isDeclineReason(row.decline_reason) ? tRef.current(DECLINE_LABEL[row.decline_reason]) : undefined,
              href: `/app/q/${row.id}`,
              tone: "warn",
            });
          }
        },
      )
      .subscribe();
    };
    // The socket must carry my session token, or RLS hides every event.
    supabase.realtime.setAuth().then(() => !closed && join());

    return () => {
      closed = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [me, router]);

  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-3" aria-live="assertive">
      {toasts.map((toast) => (
        <div
          key={toast.key}
          role="alert"
          className={`wasl-fade pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border p-3 shadow-lg ${
            toast.tone === "warn"
              ? "border-warn-ink/30 bg-warn-bg text-warn-ink"
              : toast.tone === "ok"
                ? "border-ok-ink/30 bg-ok-bg text-ok-ink"
                : "border-brand/30 bg-card text-ink"
          }`}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <b>{toast.text}</b>
            {toast.note && <span className="truncate text-sm opacity-90">«{toast.note}»</span>}
          </span>
          <Link
            href={toast.href}
            onClick={() => setToasts((l) => l.filter((x) => x.key !== toast.key))}
            className="shrink-0 rounded-xl bg-card px-3 py-2 text-sm font-semibold text-ink"
          >
            {t("فتح")}
          </Link>
          <button
            type="button"
            aria-label={t("إغلاق")}
            onClick={() => setToasts((l) => l.filter((x) => x.key !== toast.key))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg opacity-70"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
