import { ReviewsHub } from "@/components/hotel-bookings/ReviewsHub";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ bookingId?: string | string[] }>;
}) {
  const { bookingId } = await searchParams;
  const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Rate your completed stays, and edit or delete your reviews."
      />
      <ReviewsHub bookingId={id} />
    </div>
  );
}
