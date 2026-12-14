"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DECLINE_LABEL, isDeclineReason } from "@/lib/claim";

/**
 * Wherever you are in the app, when the other person does something on one of
 * your transactions (or on a QR you showed), a banner tells you who did what.
 * RLS limits the stream to rows you are part of.
 */

type Toast = { key: string; text: string; note?: string; href: string; tone: "ok" | "warn" | "info" };

const EVENT_TEXT: Record<string, { text: string; tone: Toast["tone"] }> = {
  scanned: { text: "مسح الرمز", tone: "info" },
  payer_confirmed: { text: "أكّد التسليم", tone: "info" },
  receiver_confirmed: { text: "أكّد الاستلام ✓ وأصبح الإيصال مؤكداً", tone: "ok" },
  dispute_resolved: { text: "أكّد الاستلام وحُلّ النزاع ✓", tone: "ok" },
  rejected: { text: "رفض المعاملة", tone: "warn" },
  disputed: { text: "رفض بعد التسليم، والمعاملة الآن متنازع عليها", tone: "warn" },
  cancelled: { text: "ألغى المعاملة", tone: "warn" },
  objection: { text: "اعترض على الإيصال", tone: "warn" },
  objection_reply: { text: "ردّ على الاعتراض", tone: "ok" },
};

export function LiveToasts({ me }: { me: string }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const names = useRef(new Map<string, string>());

  useEffect(() => {
    const supabase = createClient();

    const nameOf = async (id: string) => {
      if (names.current.has(id)) return names.current.get(id)!;
      const { data } = await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle();
      const n = (data?.full_name as string | undefined)?.split(" ")[0] ?? "الطرف الآخر";
      names.current.set(id, n);
      return n;
    };

    const push = (t: Toast) => {
      setToasts((list) => [...list.filter((x) => x.key !== t.key), t].slice(-3));
      if ("vibrate" in navigator) navigator.vibrate?.(t.tone === "warn" ? [60, 40, 60] : 40);
      setTimeout(() => setToasts((list) => list.filter((x) => x.key !== t.key)), 7000);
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
              text: `${await nameOf(ev.actor_id)} أرسل طلب دفعة سداد بقيمة ${kd} د.ك`,
              href: `/app/tx/${ev.transaction_id}`,
              tone: "info",
            });
            return;
          }
          const what = EVENT_TEXT[ev.event];
          if (!what) return;
          push({
            key: `e${ev.id}`,
            text: `${await nameOf(ev.actor_id)} ${what.text}`,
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
              text: `${who ?? "الطرف الآخر"} رفض الرمز`,
              note: row.decline_reason && isDeclineReason(row.decline_reason) ? DECLINE_LABEL[row.decline_reason] : undefined,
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
      {toasts.map((t) => (
        <div
          key={t.key}
          role="alert"
          className={`wasl-fade pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border p-3 shadow-lg ${
            t.tone === "warn"
              ? "border-warn-ink/30 bg-warn-bg text-warn-ink"
              : t.tone === "ok"
                ? "border-ok-ink/30 bg-ok-bg text-ok-ink"
                : "border-brand/30 bg-card text-ink"
          }`}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <b>{t.text}</b>
            {t.note && <span className="truncate text-sm opacity-90">«{t.note}»</span>}
          </span>
          <Link
            href={t.href}
            onClick={() => setToasts((l) => l.filter((x) => x.key !== t.key))}
            className="shrink-0 rounded-xl bg-card px-3 py-2 text-sm font-semibold text-ink"
          >
            فتح
          </Link>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => setToasts((l) => l.filter((x) => x.key !== t.key))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg opacity-70"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
