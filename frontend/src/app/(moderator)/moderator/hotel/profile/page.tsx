import { PageHeader } from "@/components/layout/PageHeader";
import { HotelProfileClient } from "../_components/HotelProfileClient";

// HTL-01, HTL-09, HTL-10, GEN-08: the moderator edits their own hotel
export default function HotelProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hotel profile"
        description="Edit what guests see on your hotel page: details, photos, amenities and policies."
      />
      <HotelProfileClient />
    </div>
  );
}