"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { useLang, useT } from "@/lib/i18n/client";
import { haptic } from "@/lib/haptic";

export type ReceiptData = {
  code: string;
  number: string;
  amount: string;
  words: string;
  kind: string;
  reason: string;
  payer: { name: string; email: string | null };
  receiver: { name: string; email: string | null };
  handedAt: string;
  receivedAt: string;
  objections: number;
};

const W = 1240; // A4 at 150 dpi
const H = 1754;
const M = 96; // page margin
const BRAND = "#4F46E5";
const INK = "#1E1B4B";
const MUTED = "#6B7280";
const LINE = "#E5E7EB";
const OK_BG = "#DCFCE7";
const OK_INK = "#166534";
const CORAL = "#F97066";

/**
 * Draws the receipt on a canvas (the browser shapes Arabic correctly there,
 * PDF libraries do not), puts the picture in an A4 PDF, then shares it
 * (WhatsApp etc. on phones) or downloads it.
 */
async function buildPdf(r: ReceiptData, t: ReturnType<typeof useT>, rtl: boolean, url: string) {
  const family = getComputedStyle(document.body).fontFamily;
  // Make sure the Arabic font is ready before drawing. A failed load only means a fallback font.
  await Promise.allSettled([
    document.fonts.load(`400 32px ${family}`, "وصل abc"),
    document.fonts.load(`700 32px ${family}`, "وصل abc"),
  ]);
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);

  // start = right edge in Arabic, left edge in English
  const start = rtl ? W - M : M;
  const end = rtl ? M : W - M;
  const text = (
    s: string,
    x: number,
    y: number,
    o: { size?: number; bold?: boolean; color?: string; align?: "start" | "end" | "center"; dir?: "rtl" | "ltr" } = {},
  ) => {
    c.font = `${o.bold ? 700 : 400} ${o.size ?? 28}px ${family}`;
    c.fillStyle = o.color ?? INK;
    c.direction = o.dir ?? (rtl ? "rtl" : "ltr");
    c.textAlign = o.align === "center" ? "center" : (o.align ?? "start") === "start" ? (rtl ? "right" : "left") : rtl ? "left" : "right";
    c.textBaseline = "alphabetic";
    c.fillText(s, x, y);
  };
  const wrap = (s: string, max: number, size: number, bold = false) => {
    c.font = `${bold ? 700 : 400} ${size}px ${family}`;
    const out: string[] = [];
    let line = "";
    for (const word of s.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width > max && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  };

  // Header band with the shield logo
  c.fillStyle = BRAND;
  c.fillRect(0, 0, W, 220);
  const logo = (x: number, y: number, s: number) => {
    c.save();
    c.translate(x, y);
    c.scale(s / 48, s / 48);
    c.fillStyle = "#fff";
    c.fill(new Path2D("M24 4 L40 10 V23 C40 33 33 40 24 44 C15 40 8 33 8 23 V10 Z"));
    c.strokeStyle = BRAND;
    c.lineWidth = 4.5;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke(new Path2D("M16 24 L22 30 L32 18"));
    c.fillStyle = CORAL;
    c.beginPath();
    c.arc(39, 9, 5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };
  const logoSize = 104;
  logo(rtl ? W - M - logoSize : M, 58, logoSize);
  const afterLogo = rtl ? W - M - logoSize - 28 : M + logoSize + 28;
  text(t("وصل"), afterLogo, 118, { size: 60, bold: true, color: "#fff" });
  text(t("كل كاش بوصل"), afterLogo, 168, { size: 28, color: "#E0E7FF" });
  text(t("إيصال مؤكد"), end, 128, { size: 34, bold: true, color: "#fff", align: "end" });

  // Verify QR on the other side of the amount
  const qrSize = 230;
  const qrTop = 262;
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, url, { width: qrSize, margin: 1, color: { dark: INK, light: "#ffffff" } });
  const qrX = rtl ? M : W - M - qrSize;
  c.drawImage(qr, qrX, qrTop, qrSize, qrSize);
  text(t("امسح للتحقق"), qrX + qrSize / 2, qrTop + qrSize + 36, { size: 24, color: MUTED, align: "center" });

  // Status pill
  let y = 300;
  const pill = `✓ ${t("مؤكد من الطرفين")}`;
  c.font = `700 30px ${family}`;
  const pw = c.measureText(pill).width + 56;
  c.fillStyle = OK_BG;
  c.beginPath();
  c.roundRect(rtl ? W - M - pw : M, y - 44, pw, 64, 32);
  c.fill();
  text(pill, rtl ? W - M - 28 : M + 28, y, { size: 30, bold: true, color: OK_INK });

  // Amount
  y += 130;
  text(`${r.amount} ${t("د.ك")}`, start, y, { size: 96, bold: true, color: INK, dir: rtl ? "rtl" : "ltr" });
  for (const line of wrap(r.words, W - 2 * M - qrSize - 60, 30, true)) {
    y += 52;
    text(line, start, y, { size: 30, bold: true, color: BRAND });
  }

  // Details table
  y = Math.max(y, qrTop + qrSize + 40) + 50;
  const rows: [string, string, string?][] = [
    [t("رقم الإيصال"), r.number],
    [t("النوع"), r.kind],
    [t("السبب"), r.reason],
    [t("الدافع"), r.payer.name, r.payer.email ?? t("حساب ضيف")],
    [t("المستلم"), r.receiver.name, r.receiver.email ?? t("حساب ضيف")],
    [t("وقت التسليم"), r.handedAt],
    [t("وقت الاستلام"), r.receivedAt],
    [t("طريقة التأكيد"), t("الرقم السري للطرفين عند التسليم")],
  ];
  const labelW = 300;
  const valueX = rtl ? W - M - labelW : M + labelW;
  const valueMax = W - 2 * M - labelW;
  for (const [k, v, sub] of rows) {
    c.strokeStyle = LINE;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(M, y);
    c.lineTo(W - M, y);
    c.stroke();
    y += 50;
    text(k, start, y, { size: 26, color: MUTED });
    const lines = wrap(v, valueMax, 28, true);
    lines.forEach((line, i) => text(line, valueX, y + i * 40, { size: 28, bold: true }));
    y += (lines.length - 1) * 40;
    if (sub) {
      y += 38;
      text(sub, valueX, y, { size: 22, color: MUTED, dir: sub.includes("@") ? "ltr" : undefined, align: "start" });
    }
    y += 30;
  }
  c.beginPath();
  c.moveTo(M, y);
  c.lineTo(W - M, y);
  c.stroke();

  if (r.objections > 0) {
    y += 56;
    text(`⚠ ${t("على هذا الإيصال اعتراض. افتح رابط التحقق لقراءته.")}`, start, y, { size: 26, color: "#9A3412" });
  }

  // Verify link
  y += 70;
  text(t("للتحقق من هذا الإيصال:"), start, y, { size: 28, bold: true });
  y += 46;
  text(url.replace(/^https?:\/\//, ""), start, y, { size: 26, color: BRAND, dir: "ltr", align: "start" });
  y += 40;
  text(t("يعرض الرابط حالة الإيصال الحالية من خوادم وصل."), start, y, { size: 22, color: MUTED });

  // Footer
  c.fillStyle = "#F5F5FF";
  c.fillRect(0, H - 150, W, 150);
  text(`${t("لا يمكن تعديل هذا الإيصال أو حذفه.")} ${t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}`, W / 2, H - 82, {
    size: 24,
    color: MUTED,
    align: "center",
  });

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  pdf.setProperties({ title: `${t("إيصال وصل")} ${r.number}`, creator: "Wasl" });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
  return pdf.output("blob");
}

/** Share a confirmed receipt as a PDF (phones open WhatsApp etc.), or download it on a laptop. */
export function ShareReceipt({ receipt }: { receipt: ReceiptData }) {
  const t = useT();
  const lang = useLang();
  const [state, setState] = useState<"idle" | "busy" | "saved" | "copied" | "error">("idle");

  async function sharePdf() {
    setState("busy");
    const url = `${window.location.origin}/r/${receipt.code}`;
    try {
      const blob = await buildPdf(receipt, t, lang === "ar", url);
      const file = new File([blob], `Wasl-${receipt.number}.pdf`, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: t("إيصال وصل"), text: t("إيصال مؤكد رقم {number}. للتحقق منه:", { number: receipt.number }) + ` ${url}` });
          haptic(25);
          setState("idle");
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") {
            setState("idle");
            return;
          }
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setState("saved");
      setTimeout(() => setState("idle"), 2500);
    } catch (e) {
      console.error("receipt pdf", e);
      setState("error");
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/r/${receipt.code}`;
    await navigator.clipboard.writeText(`${t("إيصال مؤكد رقم {number}. للتحقق منه:", { number: receipt.number })} ${url}`);
    setState("copied");
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={sharePdf}
        disabled={state === "busy"}
        aria-busy={state === "busy"}
        className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand font-semibold text-brand-ink hover:opacity-90 disabled:opacity-70"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v12 M8 7l4-4 4 4 M5 12v7h14v-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {state === "busy" ? t("جاري تجهيز الملف...") : state === "saved" ? t("تم تنزيل الملف ✓") : t("مشاركة الإيصال (PDF)")}
      </button>
      <button type="button" onClick={copyLink} className="h-11 text-sm font-semibold text-brand">
        {state === "copied" ? t("تم نسخ الرابط ✓") : t("نسخ رابط التحقق")}
      </button>
      {state === "error" && (
        <p role="alert" className="text-center text-sm text-warn-ink">
          {t("تعذّر تجهيز الملف. جرّب نسخ رابط التحقق بدلاً منه.")}
        </p>
      )}
    </div>
  );
}
