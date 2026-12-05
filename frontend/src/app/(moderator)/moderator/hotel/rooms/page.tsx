import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonClasses } from "@/lib/ui";
import { RoomsListClient } from "../_components/RoomsListClient";

// HTL-03, HTL-05, HTL-06: all rooms of the hotel; "Manage" opens one room
export default function HotelRoomsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Rooms"
        description="Your rooms, their prices and open dates. Open a room to edit it, change its dates, deactivate or delete it."
        actions={
          <Link href="/moderator/hotel/rooms/new" className={buttonClasses("primary", "sm")}>
            Add a room
          </Link>
        }
      />
      <RoomsListClient />
    </div>
  );
}