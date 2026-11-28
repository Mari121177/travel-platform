import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonClasses } from "@/lib/ui";
import { NewRoomClient } from "../../_components/NewRoomClient";

// HTL-03: the moderator adds a room to their hotel
export default function NewRoomPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Add a room"
        description="Each room is one bookable unit. After adding it, open dates so guests can book it."
        actions={
          <Link href="/moderator/hotel/availability" className={buttonClasses("outline", "sm")}>
            Go to availability
          </Link>
        }
      />
      <NewRoomClient />
    </div>
  );
}