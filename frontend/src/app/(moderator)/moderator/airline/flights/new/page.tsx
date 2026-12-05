import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { NewFlightClient } from "../../_components/NewFlightClient";

export const metadata: Metadata = { title: "Create flight" };

// FLT-03, FLT-04: create a flight with its cabins
export default function NewFlightPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Create flight"
        description="Add a flight with its cabins, seats, prices and free baggage."
      />
      <NewFlightClient />
    </div>
  );
}
