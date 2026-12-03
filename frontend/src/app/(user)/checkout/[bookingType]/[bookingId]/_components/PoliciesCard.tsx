"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Check, Clock, Luggage, ShieldCheck } from "@/components/ui/icons";
import { getErrorMessages } from "@/lib/api/errors";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { tierRows } from "../_lib/format";
import type { BookingPolicies, BookingType } from "../_lib/types";

export interface PoliciesCardProps {
  type: BookingType;
  policies: BookingPolicies;
  currency: string;
  /** Set once the user accepted (PAY-02 timestamp). */
  acceptedAt: string | null;
  /** Accepts the policies and moves on to payment. Throws on failure. */
  onAccept: () => Promise<void>;
}

function SectionTitle({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
      <span className="text-brand-600">{icon}</span>
      {children}
    </h3>
  );
}

function InfoList({ items }: { items: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="mt-2 divide-y divide-line rounded-xl border border-line">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
        >
          <dt className="text-slate-600">{label}</dt>
          <dd className="text-right font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** PAY-02: the provider's policies and the acceptance checkbox. */
export function PoliciesCard({
  type,
  policies,
  currency,
  acceptedAt,
  onAccept,
}: PoliciesCardProps) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[] | null>(null);

  const rows = tierRows(policies.cancellationTiers, type);
  const event = type === "flight" ? "departure" : "check-in";
  const baggage = policies.baggagePolicy;

  async function handleAccept() {
    if (!checked) return;
    setBusy(true);
    setErrors(null);
    try {
      await onAccept();
    } catch (err) {
      setErrors(getErrorMessages(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>1. {type === "flight" ? "Airline" : "Hotel"} policies</CardTitle>
        <CardDescription>
          Please read these policies. You need to accept them before you can
          pay.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <section>
          <SectionTitle icon={<ShieldCheck className="h-4 w-4" />}>
            Cancellation and refunds
          </SectionTitle>
          {rows.length > 0 ? (
            <>
              <InfoList
                items={rows.map((row) => [
                  `Cancel ${row.label.charAt(0).toLowerCase()}${row.label.slice(1)}`,
                  `${row.refundPercent}% refund`,
                ])}
              />
              <p className="helper-text">
                Cancelling later than that gives no refund. Refunds go back to
                the card you pay with.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              This {type === "flight" ? "airline" : "hotel"} does not give a
              refund if you cancel before {event}.
            </p>
          )}
        </section>

        {type === "flight" && baggage && (
          <section>
            <SectionTitle icon={<Luggage className="h-4 w-4" />}>
              Baggage
            </SectionTitle>
            <InfoList
              items={[
                [
                  "Free checked bags per passenger",
                  baggage.freeBags ?? "—",
                ],
                [
                  "Maximum weight per bag",
                  baggage.maxBagWeightKg != null
                    ? `${baggage.maxBagWeightKg} kg`
                    : "—",
                ],
                [
                  "Extra bags",
                  baggage.maxExtraBagsPerPassenger > 0 &&
                  baggage.extraBagPrice != null
                    ? `${formatCurrency(baggage.extraBagPrice, currency)} each, up to ${baggage.maxExtraBagsPerPassenger} per passenger`
                    : "Not available",
                ],
              ]}
            />
          </section>
        )}

        {type === "hotel" && (
          <section>
            <SectionTitle icon={<Clock className="h-4 w-4" />}>
              Check-in and check-out
            </SectionTitle>
            <InfoList
              items={[
                ["Check-in from", policies.checkInTime ?? "—"],
                ["Check-out by", policies.checkOutTime ?? "—"],
              ]}
            />
          </section>
        )}
      </CardContent>

      <div className="space-y-4 border-t border-line px-5 py-4 sm:px-6">
        {acceptedAt ? (
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
            <Check className="h-4 w-4" />
            You accepted these policies on {formatDateTime(acceptedAt)}.
          </p>
        ) : (
          <>
            {errors && (
              <Alert variant="error" onDismiss={() => setErrors(null)}>
                {errors.join(" ")}
              </Alert>
            )}
            <Checkbox
              checked={checked}
              onChange={(event) => setChecked(event.target.checked)}
              disabled={busy}
              label={`I have read and accept the ${type === "flight" ? "airline's cancellation and baggage policies" : "hotel's cancellation policy and check-in/check-out times"}.`}
            />
            <div className="flex justify-end">
              <Button
                onClick={handleAccept}
                disabled={!checked}
                loading={busy}
                className="w-full sm:w-auto"
              >
                Accept and continue to payment
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
