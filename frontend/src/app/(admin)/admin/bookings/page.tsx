import type { Metadata } from "next";
import { BookingsClient } from "./BookingsClient";

export const metadata: Metadata = {
  title: "Bookings",
};

export default function AdminBookingsPage() {
  return <BookingsClient />;
}