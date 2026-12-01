import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonClasses } from "@/lib/ui";
import { AvailabilityCalendar } from "../_components/AvailabilityCalendar";

// HTL-04, HTL-06, HTL-08: room-by-night status calendar and date ranges
export default function HotelAvailabilityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability"
        description="See which rooms are free, booked or closed each night, and open or block dates."
        actions={
          <Link href="/moderator/hotel/rooms/new" className={buttonClasses("outline", "sm")}>
            Add a room
          </Link>
        }
      />
      <AvailabilityCalendar />
    </div>
  );
}