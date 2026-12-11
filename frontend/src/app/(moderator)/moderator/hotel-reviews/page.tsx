import { ModeratorReviews } from "@/components/hotel-bookings/ModeratorReviews";
import { PageHeader } from "@/components/layout/PageHeader";

export default function HotelReviewsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Guest reviews"
        description="Reviews for your hotel. Reply to thank guests or address their feedback."
      />
      <ModeratorReviews />
    </div>
  );
}
