import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { FlightBookingsClient } from "../../../_components/FlightBookingsClient";

export const metadata: Metadata = { title: "Flight bookings" };

// FLT-29: bookings, seats remaining, passenger list and CSV export
export default async function FlightBookingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings and passengers"
        description="Who booked this flight, the seats remaining per cabin and the passenger list."
      />
      <FlightBookingsClient flightId={id} />
    </div>
  );
}
