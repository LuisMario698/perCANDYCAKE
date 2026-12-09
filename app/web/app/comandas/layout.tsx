import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Comandas en vivo",
  robots: { index: false, follow: false },
  manifest: "/comandas.webmanifest",
};

export default function ComandasLayout({ children }: { children: ReactNode }) {
  return children;
}
