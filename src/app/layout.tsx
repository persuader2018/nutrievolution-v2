import type { Metadata, Viewport } from "next";
import {
  Commissioner,
  Red_Hat_Display,
  Red_Hat_Mono,
} from "next/font/google";
import { NutritionProvider } from "@/lib/store";
import { PwaRegister } from "@/components/PwaRegister";
import { CookieBanner } from "@/components/CookieBanner";
import "./globals.css";

const redHatDisplay = Red_Hat_Display({
  variable: "--font-red-hat-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const commissioner = Commissioner({
  variable: "--font-commissioner",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const redHatMono = Red_Hat_Mono({
  variable: "--font-red-hat-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Nutrievolution — Diario nutricional con IA",
    template: "%s · Nutrievolution",
  },
  description:
    "Controla tus calorías, macros, hidratación y evolución corporal de forma privada, clara y con análisis fotográfico mediante inteligencia artificial.",
  applicationName: "Nutrievolution",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nutrievolution",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#005036",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${redHatDisplay.variable} ${commissioner.variable} ${redHatMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="min-h-full bg-background text-on-background font-sans antialiased selection:bg-primary-soft selection:text-on-primary-soft">
        <NutritionProvider>
          <PwaRegister />
          {children}
          <CookieBanner />
        </NutritionProvider>
      </body>
    </html>
  );
}
