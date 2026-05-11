import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz", "SOFT"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TIKI: watch football with live tactical notes",
  description:
    "Point your phone at any football match. TIKI draws the tactics on the action and explains the play in the voice you pick.",
  applicationName: "TIKI",
  authors: [{ name: "karankumar24" }],
  keywords: [
    "football",
    "soccer",
    "tactics",
    "AI",
    "agent",
    "co-watcher",
    "live commentary",
    "Champions League",
    "La Liga",
    "Premier League",
  ],
  openGraph: {
    title: "TIKI: tactical co-watcher",
    description: "Tactics drawn live on the action. Voice commentary in the style you pick.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#d97757",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* iOS Safari: NEVER set apple-mobile-web-app-capable=yes — standalone mode breaks getUserMedia.
            See docs/implementation/mobile-web.md + RISK_REGISTER.md (M1). */}
        <meta name="apple-mobile-web-app-capable" content="no" />
        <meta name="format-detection" content="telephone=no" />
      </head>
      <body className="min-h-full flex flex-col bg-cream-100 text-ink-900 font-sans" suppressHydrationWarning>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
