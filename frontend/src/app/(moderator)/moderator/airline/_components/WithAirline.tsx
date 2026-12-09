"use client";

import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Building } from "@/components/ui/icons";
import { CardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getAirline, type Airline } from "../_lib/api";
import { useAsync } from "../_lib/useAsync";

export interface AirlineContext {
  airline: Airline;
  airlineId: string;
  reload: () => void;
}

// Loads the airline assigned to the logged-in moderator and handles the
// loading, error and "no airline" states for every page of this area.
export function WithAirline({
  children,
}: {
  children: (context: AirlineContext) => ReactNode;
}) {
  const { user, status } = useAuth();
  const isAirlineModerator = user?.role === "airline_moderator";
  const airlineId = isAirlineModerator ? (user?.assignedProviderId ?? null) : null;
  const query = useAsync<Airline | null>(
    () => (airlineId ? getAirline(airlineId) : Promise.resolve(null)),
    [airlineId],
  );

  if (status === "loading" || (query.loading && !query.data)) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/3" />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!isAirlineModerator) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="This area is for airline moderators"
        description="Log in with an airline moderator account to manage an airline."
      />
    );
  }

  if (!airlineId) {
    return (
      <EmptyState
        icon={<Building className="h-6 w-6" />}
        title="No airline is assigned to your account"
        description="Ask an administrator to assign an airline to your account, then reload this page."
      />
    );
  }

  if (!query.data) {
    return (
      <ErrorState
        title="We could not load your airline"
        messages={getErrorMessages(query.error)}
        onRetry={query.reload}
      />
    );
  }

  return (
    <>{children({ airline: query.data, airlineId, reload: query.reload })}</>
  );
}
