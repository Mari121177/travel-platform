import { PageHeader } from "@/components/layout/PageHeader";
import { HotelDashboardClient } from "./_components/HotelDashboardClient";

// HTL-01, HTL-03: overview of the moderator's hotel
export default function HotelDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Hotel dashboard" description="Your hotel at a glance: this week's rooms and what's left to set up." />
      <HotelDashboardClient />
    </div>
  );
}