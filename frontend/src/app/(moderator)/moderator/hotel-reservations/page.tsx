import { ModeratorReservations } from "@/components/hotel-bookings/ModeratorReservations";
import { PageHeader } from "@/components/layout/PageHeader";

export default function HotelReservationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hotel reservations"
        description="Reservations for your hotel, with the guest, the stay and the status."
      />
      <ModeratorReservations />
    </div>
  );
}
