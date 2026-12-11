import { PageHeader } from "@/components/layout/PageHeader";
import { BookingDetailsClient } from "../_components/BookingDetailsClient";

export default async function FlightBookingDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Flight booking details"
        description="Your booking, e-ticket and cancellation options."
      />
      <BookingDetailsClient id={id} />
    </div>
  );
}