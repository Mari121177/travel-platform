import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import type { FlightBookingStatus } from "../_lib/types";

const VARIANTS: Record<FlightBookingStatus, BadgeVariant> = {
  PendingPayment: "warning",
  Confirmed: "success",
  Expired: "neutral",
  Cancelled: "danger",
  Completed: "info",
};

const LABELS: Record<FlightBookingStatus, string> = {
  PendingPayment: "Pending payment",
  Confirmed: "Confirmed",
  Expired: "Expired",
  Cancelled: "Cancelled",
  Completed: "Completed",
};

export function FlightStatusBadge({ status }: { status: FlightBookingStatus }) {
  return <Badge variant={VARIANTS[status]}>{LABELS[status]}</Badge>;
}