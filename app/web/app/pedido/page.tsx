import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderStatusPage } from "@/components/menu/OrderStatusPage";
import { PageHeader } from "@/components/PageHeader";
import { OrderStatusSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Tu pedido" };

export default function PedidoRoute() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader current="order" />
          <main className="split-page status-split">
            <OrderStatusSkeleton />
          </main>
        </>
      }
    >
      <OrderStatusPage />
    </Suspense>
  );
}
