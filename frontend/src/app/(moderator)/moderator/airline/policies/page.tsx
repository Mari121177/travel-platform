import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { PoliciesClient } from "../_components/PoliciesClient";

export const metadata: Metadata = { title: "Airline policies" };

// FLT-08, FLT-09: extra baggage and cancellation tiers
export default function AirlinePoliciesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Policies"
        description="Set the extra baggage rules and the cancellation refund tiers."
      />
      <PoliciesClient />
    </div>
  );
}
