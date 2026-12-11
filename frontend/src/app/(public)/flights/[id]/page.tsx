import { Suspense } from "react";
import { FlightDetailsClient } from "./FlightDetailsClient";

export default function FlightDetailsPage() {
  return (
    <div className="container-page py-8 sm:py-10">
      <Suspense fallback={null}>
        <FlightDetailsClient />
      </Suspense>
    </div>
  );
}