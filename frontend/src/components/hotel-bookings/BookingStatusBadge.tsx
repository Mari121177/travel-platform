import { Badge } from "@/components/ui/Badge";
import { STATUS_LABELS, STATUS_VARIANTS } from "@/lib/hotel-bookings/format";
import type { BookingStatus } from "@/lib/hotel-bookings/types";

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge variant={STATUS_VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>;
}
