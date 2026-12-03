import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Building } from "@/components/ui/icons";
import { buttonClasses } from "@/lib/ui";

// HTL-03, HTL-05, HTL-06: the rooms list (edit, deactivate, delete) comes in a
// follow-up PR once GET /api/hotels/:id/rooms is merged.
export default function HotelRoomsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Rooms"
        description="List your rooms, edit them, deactivate or delete them."
        actions={
          <Link href="/moderator/hotel/rooms/new" className={buttonClasses("primary", "sm")}>
            Add a room
          </Link>
        }
      />
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="The rooms list is coming soon"
        description="You can already add rooms and open or block their dates. Editing, deactivating and deleting rooms will be here soon."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/moderator/hotel/rooms/new" className={buttonClasses("primary")}>
              Add a room
            </Link>
            <Link href="/moderator/hotel/availability" className={buttonClasses("outline")}>
              Open availability
            </Link>
          </div>
        }
      />
    </div>
  );
}