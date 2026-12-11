import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProfileClient } from "../_components/ProfileClient";

export const metadata: Metadata = { title: "Airline profile" };

// FLT-01, GEN-08: the moderator edits the airline name, code and logo
export default function AirlineProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Airline profile"
        description="Edit the airline name, IATA code and logo."
      />
      <ProfileClient />
    </div>
  );
}
