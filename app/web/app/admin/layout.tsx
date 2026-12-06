import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { absolute: "Candy Cake Staff" },
  manifest: "/admin.webmanifest",
  icons: { icon: "/icons/staff-192.png", apple: "/icons/staff-192.png" },
  appleWebApp: { capable: true, title: "CC Staff", statusBarStyle: "black-translucent" },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
