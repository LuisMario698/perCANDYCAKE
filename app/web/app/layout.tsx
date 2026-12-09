import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import type { ReactNode } from "react";
import { DemoBanner } from "@/components/DemoBanner";
import { LangProvider } from "@/components/LangProvider";
import { SwRegister } from "@/components/SwRegister";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Candy Cake · Menú Digital", template: "%s · Candy Cake" },
  description: "Menú digital, pedidos en línea, reservaciones y fila virtual de Candy Cake, Puerto Peñasco.",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Candy Cake", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#23140E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-MX" className={`${poppins.variable} ${inter.variable}`}>
      <body>
        <LangProvider>
          <DemoBanner />
          {children}
          <SwRegister />
        </LangProvider>
      </body>
    </html>
  );
}
