import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { FlightsListClient } from "../_components/FlightsListClient";

export const metadata: Metadata = { title: "Flights" };

// FLT-03, FLT-05, FLT-06, FLT-30: the moderator's flights and their status
export default function AirlineFlightsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Flights"
        description="All flights of your airline. Times are local to each airport."
      />
      <FlightsListClient />
    </div>
  );
}
