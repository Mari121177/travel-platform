import { BookingList } from "@/components/hotel-bookings/BookingList";
import { PageHeader } from "@/components/layout/PageHeader";

export default function HotelBookingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My hotel reservations"
        description="Your upcoming, past and cancelled stays."
      />
      <BookingList />
    </div>
  );
}
