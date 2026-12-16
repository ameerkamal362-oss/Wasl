import type { Metadata, Viewport } from "next";
import { Readex_Pro } from "next/font/google";
import "./globals.css";
import { getLang } from "@/lib/i18n/server";
import { dirOf, makeT } from "@/lib/i18n/core";
import { LangProvider } from "@/lib/i18n/client";

const readex = Readex_Pro({
  variable: "--font-readex",
  subsets: ["arabic", "latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = makeT(await getLang());
  return {
    title: {
      default: t("وصل · كل كاش بوصل"),
      template: t("%s · وصل"),
    },
    description: t(
      "إيصال رقمي مؤكد لكل مبلغ نقدي بينك وبين الآخرين: دفعات وسلف، يؤكدها الطرفان بالرقم السري.",
    ),
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0e24" },
  ],
};

// Runs before paint so the saved theme never flashes.
const themeScript = `try{var t=localStorage.getItem('wasl-theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t}}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      dir={dirOf(lang)}
      data-theme="light"
      className={`${readex.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
