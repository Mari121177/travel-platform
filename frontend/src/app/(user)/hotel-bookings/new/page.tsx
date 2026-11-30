import { NewBookingForm } from "@/components/hotel-bookings/NewBookingForm";
import { PageHeader } from "@/components/layout/PageHeader";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

// Linked from the hotel page: /hotel-bookings/new?hotelId=...&roomIds=id1,id2&checkIn=...&checkOut=...&guests=2
export default async function NewHotelBookingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reserve your rooms"
        description="Choose who stays in each room, check the price and the cancellation policy, then hold the rooms while you pay."
      />
      <NewBookingForm
        hotelId={first(params.hotelId)}
        roomIds={first(params.roomIds)}
        checkIn={first(params.checkIn)}
        checkOut={first(params.checkOut)}
        guests={first(params.guests)}
      />
    </div>
  );
}
