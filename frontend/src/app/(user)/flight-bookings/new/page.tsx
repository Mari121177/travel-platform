import { PageHeader } from "@/components/layout/PageHeader";
import { NewBookingClient } from "../_components/NewBookingClient";

export default async function NewFlightBookingPage({
  searchParams,
}: {
  searchParams: Promise<{
    flightId?: string;
    returnFlightId?: string;
    cabinClass?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Book your flight"
        description="Enter passenger details, review the summary, then reserve your seats for 10 minutes."
      />
      <NewBookingClient
        flightId={params.flightId ?? ""}
        returnFlightId={params.returnFlightId}
        cabinClass={params.cabinClass ?? ""}
      />
    </div>
  );
}