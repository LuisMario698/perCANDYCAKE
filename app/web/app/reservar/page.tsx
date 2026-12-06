import type { Metadata } from "next";
import { ReservationPage } from "@/components/ReservationPage";

export const metadata: Metadata = { title: "Reservar" };

export default function Page() {
  return <ReservationPage />;
}
