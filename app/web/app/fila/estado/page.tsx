import type { Metadata } from "next";
import { Suspense } from "react";
import { QueueStatusPage } from "@/components/queue/QueueStatusPage";

export const metadata: Metadata = { title: "Mi lugar en la fila" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <QueueStatusPage />
    </Suspense>
  );
}
