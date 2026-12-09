import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { FlightDetailsClient } from "../../_components/FlightDetailsClient";

export const metadata: Metadata = { title: "Flight details" };

// FLT-04, FLT-05, FLT-06, FLT-30: flight, cabins, seats, prices and status
export default async function FlightDetailsModeratorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Flight details"
        description="The flight, its cabins, seat counts, prices and status."
      />
      <FlightDetailsClient flightId={id} />
    </div>
  );
}
