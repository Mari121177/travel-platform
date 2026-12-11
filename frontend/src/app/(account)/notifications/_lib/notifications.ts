import type { ComponentType, SVGProps } from "react";
import type { BadgeVariant } from "@/components/ui/Badge";
import {
  AlertTriangle,
  Bell,
  Check,
  Clock,
  CreditCard,
  Plane,
  ShieldCheck,
  X,
} from "@/components/ui/icons";
import { formatDate } from "@/lib/utils";

/** GET /api/notifications item (GEN-01). */
export interface NotificationItem {
  _id: string;
  type: string;
  message: string;
  data?: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/** GET /api/notifications (10 per page, GEN-05). */
export interface NotificationPage {
  items: NotificationItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface TypeStyle {
  label: string;
  icon: Icon;
  variant: BadgeVariant;
}

const STYLES: Record<string, TypeStyle> = {
  BOOKING_CONFIRMED: { label: "Booking confirmed", icon: Check, variant: "success" },
  BOOKING_CANCELLED: { label: "Booking cancelled", icon: X, variant: "neutral" },
  FLIGHT_SCHEDULE_CHANGED: { label: "Schedule change", icon: Clock, variant: "warning" },
  FLIGHT_CANCELLED: { label: "Flight cancelled", icon: Plane, variant: "danger" },
  REFUND_ISSUED: { label: "Refund", icon: CreditCard, variant: "success" },
  REFUND_FAILED: { label: "Refund failed", icon: AlertTriangle, variant: "danger" },
  ACCOUNT_SUSPENDED: { label: "Account suspended", icon: ShieldCheck, variant: "danger" },
  ACCOUNT_REACTIVATED: { label: "Account reactivated", icon: ShieldCheck, variant: "success" },
  PROVIDER_DEACTIVATED: { label: "Provider deactivated", icon: AlertTriangle, variant: "danger" },
  PROVIDER_REACTIVATED: { label: "Provider reactivated", icon: Check, variant: "success" },
};

const FALLBACK: TypeStyle = { label: "Update", icon: Bell, variant: "brand" };

export function typeStyle(type: string): TypeStyle {
  return STYLES[type] ?? FALLBACK;
}

const ICON_COLORS: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-600",
  brand: "bg-brand-50 text-brand-600",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  danger: "bg-red-50 text-red-600",
  info: "bg-sky-50 text-sky-600",
};

export function iconColor(variant: BadgeVariant): string {
  return ICON_COLORS[variant];
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Where a notification leads, if anywhere. */
export function notificationLink(
  item: NotificationItem,
): { href: string; label: string } | null {
  const data = item.data ?? {};
  const bookingType = asString(data.bookingType);
  const bookingId = asString(data.bookingId);
  const isBooking =
    (bookingType === "flight" || bookingType === "hotel") && bookingId;

  if (item.type === "REFUND_ISSUED" || item.type === "REFUND_FAILED") {
    // The refund status lives on the checkout page (PAY-03).
    return isBooking
      ? { href: `/checkout/${bookingType}/${bookingId}`, label: "View refund" }
      : null;
  }

  if (isBooking) {
    return {
      href:
        bookingType === "flight"
          ? `/flight-bookings/${bookingId}`
          : `/hotel-bookings/${bookingId}`,
      label: "View booking",
    };
  }

  if (item.type === "FLIGHT_SCHEDULE_CHANGED") {
    return { href: "/flight-bookings", label: "My flight bookings" };
  }

  return null;
}

/** "Just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(value: string, now: number): string {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return formatDate(value);
}
