import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { DashboardClient } from "./_components/DashboardClient";

export const metadata: Metadata = { title: "Airline dashboard" };

// FLT-01, FLT-30: overview of the moderator's airline
export default function AirlineDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Airline dashboard"
        description="Your airline, setup progress and next departures."
      />
      <DashboardClient />
    </div>
  );
}
