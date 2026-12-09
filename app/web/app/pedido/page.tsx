import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderStatusPage } from "@/components/menu/OrderStatusPage";

export const metadata: Metadata = { title: "Tu pedido" };

export default function PedidoRoute() {
  return (
    <Suspense>
      <OrderStatusPage />
    </Suspense>
  );
}
