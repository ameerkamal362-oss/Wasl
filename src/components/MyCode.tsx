import QRCode from "qrcode";
import { requestOrigin } from "@/lib/origin";
import type { CurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";

/** The user's personal QR: scanning it opens a new transaction with them. */
export async function MyCode({ user }: { user: CurrentUser }) {
  const t = await getT();
  const url = `${await requestOrigin()}/app/new?to=${user.publicCode}`;
  const svg = await QRCode.toString(url, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1E1B4B", light: "#FFFFFF" },
  });
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-brand bg-white p-5 text-center text-[#1E1B4B]">
      <div
        role="img"
        aria-label={t("الرمز الشخصي: {name}", { name: user.fullName })}
        className="w-60 max-w-full [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className="text-lg font-bold">{user.fullName}</p>
      <p dir="ltr" className="text-sm text-[#5B5A7A]">
        {user.email}
      </p>
    </div>
  );
}
