import { PageHeader } from "@/components/layout/PageHeader";
import { MyBookingsClient } from "./_components/MyBookingsClient";

export default function FlightBookingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My flight bookings"
        description="Upcoming, past and cancelled flights."
      />
      <MyBookingsClient />
    </div>
  );
}