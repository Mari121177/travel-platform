import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { EditFlightClient } from "../../../_components/EditFlightClient";

export const metadata: Metadata = { title: "Edit flight" };

// FLT-05: change the times and airports of a scheduled flight
export default async function EditFlightPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit flight"
        description="Change the schedule of a flight that has not departed."
      />
      <EditFlightClient flightId={id} />
    </div>
  );
}
