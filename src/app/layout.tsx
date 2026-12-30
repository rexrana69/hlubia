import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import PWAStatus from "../components/PWAStatus";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const viewport: Viewport = {
  themeColor: "#171233",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://soren-alpha.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: "Hlubia — Your world, shared with your person",
  description:
    "One private space for the memories you make, the plans you share, and the everyday life you manage together. Spark daily questions, Memory Drop recaps, 13-month calendar, travel map, and shared finances.",
  keywords: [
    "Hlubia",
    "private couple space",
    "best friends space",
    "13 month calendar",
    "couple app Nepal",
    "shared calendar",
    "memory drop recap",
  ],
  authors: [{ name: "Rex Rana", url: "mailto:rexrana69@gmail.com" }],
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    url: APP_URL,
    siteName: "Hlubia",
    title: "Hlubia — Your world, shared with your person",
    description: "Connect, remember, and organize inside a quiet candlelit room built for two.",
    images: ["/hlubia-room.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hlubia — Your world, shared with your person",
    description: "Connect, remember, and organize inside a quiet private room for two.",
    images: ["/hlubia-room.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Hlubia",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PWAStatus />
        {children}
      </body>
    </html>
  );
}
