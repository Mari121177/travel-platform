"use client";

import { useEffect, useState } from "react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { CreditCard } from "@/components/ui/icons";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { checkoutApi } from "../_lib/api";
import { REFUND_REASON_LABELS } from "../_lib/format";
import type { BookingType, Refund, RefundStatus } from "../_lib/types";

const STATUS_VARIANTS: Record<RefundStatus, BadgeVariant> = {
  Pending: "warning",
  Refunded: "success",
  Failed: "danger",
};

const STATUS_TEXT: Record<RefundStatus, string> = {
  Pending:
    "Stripe is processing your refund. Refresh this page to see the latest status.",
  Refunded:
    "Your refund was issued to the card you paid with. Your bank may take 5 to 10 business days to show it.",
  Failed:
    "Stripe could not process this refund. Please contact support so we can help.",
};

type State =
  | { status: "loading" }
  | { status: "none" }
  | { status: "error"; messages: string[] }
  | { status: "done"; refund: Refund };

export interface RefundPanelProps {
  type: BookingType;
  bookingId: string;
  /** Show nothing (instead of "no refund") when the booking has no refund. */
  hideWhenMissing?: boolean;
}

/** PAY-03: refund status (Pending, Refunded, Failed) for a booking. */
export function RefundPanel({
  type,
  bookingId,
  hideWhenMissing = false,
}: RefundPanelProps) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    checkoutApi
      .refund(type, bookingId, controller.signal)
      .then((refund) => setState({ status: "done", refund }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setState({ status: "none" });
          return;
        }
        setState({ status: "error", messages: getErrorMessages(err) });
      });
    return () => controller.abort();
  }, [type, bookingId, reloadKey]);

  if (state.status === "loading") {
    return hideWhenMissing ? null : <CardSkeleton />;
  }

  if (state.status === "error") {
    return hideWhenMissing ? null : (
      <ErrorState
        title="Could not load the refund"
        messages={state.messages}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  if (state.status === "none") {
    if (hideWhenMissing) return null;
    return (
      <Card>
        <CardHeader>
          <CardTitle>Refund</CardTitle>
          <CardDescription>
            This booking has no refund. Under the provider&apos;s cancellation
            policy, the refund for this cancellation was 0.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { refund } = state;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand-600" />
              Refund
            </CardTitle>
            <CardDescription className="mt-1">
              {STATUS_TEXT[refund.status]}
            </CardDescription>
          </div>
          <Badge variant={STATUS_VARIANTS[refund.status]}>
            {refund.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Amount</dt>
            <dd className="text-lg font-bold text-ink">
              {formatCurrency(refund.amount, refund.currency)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500">Reason</dt>
            <dd className="text-right font-medium text-ink">
              {REFUND_REASON_LABELS[refund.reason] ?? refund.reason}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500">Requested</dt>
            <dd className="text-right font-medium text-ink">
              {formatDateTime(refund.createdAt)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-500">Last update</dt>
            <dd className="text-right font-medium text-ink">
              {formatDateTime(refund.updatedAt)}
            </dd>
          </div>
          {refund.stripeRefundId && (
            <div className="flex items-start justify-between gap-4">
              <dt className="text-slate-500">Stripe reference</dt>
              <dd className="break-all text-right font-mono text-xs text-slate-600">
                {refund.stripeRefundId}
              </dd>
            </div>
          )}
        </dl>
        {refund.status === "Pending" && (
          <div className="mt-4 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Refresh status
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
