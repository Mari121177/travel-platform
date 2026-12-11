"use client";

import { useCallback } from "react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessage } from "@/lib/api/errors";
import type { RefundInfo } from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";

const STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  pending: { label: "Pending", variant: "warning" },
  refunded: { label: "Refunded", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
};

/** PAY-03: status of the refund of a cancelled flight booking or hotel reservation.
 *  A 404 from the API means there is no refund. */
export function RefundStatus({
  bookingId,
  type = "hotel",
}: {
  bookingId: string;
  type?: "flight" | "hotel";
}) {
  const load = useCallback(
    async (signal: AbortSignal): Promise<RefundInfo | null> => {
      try {
        return await api.get<RefundInfo>(`/bookings/${type}/${bookingId}/refund`, { signal });
      } catch (error) {
        if (error instanceof ApiError && error.isNotFound) return null;
        throw error;
      }
    },
    [bookingId, type],
  );
  const { state, fetching, reload } = useRemote(load);

  if (state.status === "loading") {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Spinner size="sm" /> Checking the refund status...
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-red-600">
          {getErrorMessage(state.error)}
        </p>
        <Button size="sm" variant="outline" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }

  if (state.data === null) {
    return (
      <p className="text-sm text-slate-500">
        No refund record was found for this reservation. If you expected a refund, contact support.
      </p>
    );
  }

  const raw = state.data.status ?? "";
  const known = STATUS[raw.toLowerCase()];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-slate-600">Refund status</span>
        <Badge variant={known?.variant ?? "neutral"}>{known?.label ?? (raw || "Unknown")}</Badge>
      </div>
      {known?.label === "Failed" && (
        <p className="text-xs text-slate-500">The refund could not be completed yet. Contact support if it does not arrive.</p>
      )}
      <Button size="sm" variant="ghost" loading={fetching} onClick={reload}>
        Refresh status
      </Button>
    </div>
  );
}
