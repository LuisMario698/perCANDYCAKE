import type { Metadata } from "next";
import { QueueJoinPage } from "@/components/queue/QueueJoinPage";

export const metadata: Metadata = { title: "Fila virtual" };

export default function Page() {
  return <QueueJoinPage />;
}
