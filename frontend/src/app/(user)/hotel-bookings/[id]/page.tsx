import { BookingDetails } from "@/components/hotel-bookings/BookingDetails";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function HotelBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ held?: string | string[] }>;
}) {
  const { id } = await params;
  const { held } = await searchParams;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservation details"
        description="Check your stay, pay while the rooms are held, or cancel."
      />
      <BookingDetails id={id} justHeld={held === "1"} />
    </div>
  );
}
