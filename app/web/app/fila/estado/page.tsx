import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { QueueStatusPage } from "@/components/queue/QueueStatusPage";
import { QueueStatusSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Mi lugar en la fila" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader current="queue" />
          <main className="split-page status-split">
            <QueueStatusSkeleton />
          </main>
        </>
      }
    >
      <QueueStatusPage />
    </Suspense>
  );
}
