"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { ApiError, getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { buttonClasses } from "@/lib/ui";
import { formatCurrency } from "@/lib/utils";
import { HoldTimer } from "./_components/HoldTimer";
import { PaymentForm } from "./_components/PaymentForm";
import { PoliciesCard } from "./_components/PoliciesCard";
import { checkoutApi } from "./_lib/api";
import { myBookingsHref } from "./_lib/format";
import type { CheckoutInfo, PaymentStart } from "./_lib/types";

/** policies -> starting -> payment -> confirming (-> slow if the webhook is late) */
type Step = "policies" | "starting" | "payment" | "confirming" | "slow";

// 409 messages from the payments and booking APIs.
const ALREADY_PAID = /already (paid|succeeded)/i;
const HOLD_EXPIRED = /expired/i;
const STATUS_CHANGED = /this booking is|cannot pay for a|awaits payment/i;
const POLL_EVERY_MS = 2000;
const POLL_ATTEMPTS = 30; // about one minute

export interface CheckoutFlowProps {
  info: CheckoutInfo;
  /** New booking state after payment (Confirmed, or Expired if paid too late). */
  onSettled: (info: CheckoutInfo) => void;
  onHoldExpired: () => void;
  /** Reload the booking state from the server. */
  onReload: () => void;
}

/** PAY-01 + PAY-02 for a Pending Payment booking whose hold is still valid. */
export function CheckoutFlow({
  info,
  onSettled,
  onHoldExpired,
  onReload,
}: CheckoutFlowProps) {
  const type = info.bookingType;
  const bookingId = info.bookingId;
  const amountLabel = formatCurrency(info.totalPrice, info.currency);

  const [acceptedAt, setAcceptedAt] = useState(info.policiesAcceptedAt);
  const [step, setStep] = useState<Step>(
    info.policiesAcceptedAt ? "starting" : "policies",
  );
  const [start, setStart] = useState<PaymentStart | null>(null);
  const [startErrors, setStartErrors] = useState<string[] | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [needsRetry, setNeedsRetry] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pollRound, setPollRound] = useState(0);

  // A 409 usually means the booking changed (paid, expired or cancelled).
  // Returns false when the caller should just show the message instead
  // (e.g. the provider was deactivated).
  const handleConflict = useCallback(
    (err: ApiError): boolean => {
      if (ALREADY_PAID.test(err.message)) {
        setStep("confirming");
        return true;
      }
      if (HOLD_EXPIRED.test(err.message)) {
        onHoldExpired();
        return true;
      }
      if (STATUS_CHANGED.test(err.message)) {
        onReload();
        return true;
      }
      return false;
    },
    [onHoldExpired, onReload],
  );

  const beginPayment = useCallback(async () => {
    setStep("starting");
    setStartErrors(null);
    try {
      const result = await checkoutApi.startPayment(type, bookingId);
      if (!result.clientSecret) {
        setStart(null);
        setStartErrors(["The payment could not be started. Please try again."]);
      } else {
        setStart(result);
      }
      setStep("payment");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && handleConflict(err)) {
        return;
      }
      if (err instanceof ApiError && err.status === 400 && /polic/i.test(err.message)) {
        setAcceptedAt(null);
        setStep("policies");
        return;
      }
      setStartErrors(getErrorMessages(err));
      setStep("payment");
    }
  }, [type, bookingId, handleConflict]);

  // Policies were accepted earlier (e.g. the page was reloaded): go straight to payment.
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current || !info.policiesAcceptedAt) return;
    startedRef.current = true;
    void beginPayment();
  }, [info.policiesAcceptedAt, beginPayment]);

  async function acceptPolicies() {
    try {
      const result = await checkoutApi.acceptPolicies(type, bookingId);
      setAcceptedAt(result.acceptedAt);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && handleConflict(err)) {
        return;
      }
      throw err; // shown inside the policies card
    }
    await beginPayment();
  }

  // Before confirming again after a failure: the backend checks the hold and
  // returns the client secret (a new one if the old PaymentIntent was cancelled).
  async function prepareRetry(): Promise<boolean> {
    if (!start) return false;
    setPayError(null);
    setNotice(null);
    try {
      const result = await checkoutApi.retryPayment(start.payment.id);
      const changed = result.clientSecret !== start.clientSecret;
      setStart(result);
      setNeedsRetry(false);
      if (changed) {
        setNotice("Please enter your card details again.");
        return false;
      }
      return true;
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409 && handleConflict(err))) {
        setPayError(getErrorMessage(err));
      }
      return false;
    }
  }

  function handleFailed(message: string) {
    setPayError(message);
    setNeedsRetry(true);
  }

  function handlePaid() {
    setPayError(null);
    setStep("confirming");
  }

  // The booking is confirmed only by the Stripe webhook, so wait for it.
  useEffect(() => {
    if (step !== "confirming") return;
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;

    async function poll() {
      attempts += 1;
      try {
        const latest = await checkoutApi.info(type, bookingId);
        if (cancelled) return;
        if (latest.status !== "PendingPayment") {
          onSettled(latest);
          return;
        }
      } catch {
        // A failed check is retried below.
      }
      if (cancelled) return;
      if (attempts >= POLL_ATTEMPTS) {
        setStep("slow");
        return;
      }
      timer = window.setTimeout(poll, POLL_EVERY_MS);
    }

    timer = window.setTimeout(poll, 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, pollRound, type, bookingId, onSettled]);

  const handleExpire = useCallback(() => {
    // Once paid, the webhook decides (it refunds automatically if too late).
    if (step === "confirming" || step === "slow") return;
    onHoldExpired();
  }, [step, onHoldExpired]);

  const paid = step === "confirming" || step === "slow";

  return (
    <div className="space-y-6">
      {!paid && (
        <HoldTimer
          type={type}
          holdExpiresAt={info.holdExpiresAt}
          onExpire={handleExpire}
        />
      )}

      <PoliciesCard
        type={type}
        policies={info.policies}
        currency={info.currency}
        acceptedAt={acceptedAt}
        onAccept={acceptPolicies}
      />

      <Card>
        <CardHeader>
          <CardTitle>2. Payment</CardTitle>
          <CardDescription>
            {step === "policies"
              ? "Accept the policies above to continue."
              : `You will be charged ${amountLabel}.`}
          </CardDescription>
        </CardHeader>

        {step !== "policies" && (
          <CardContent className="space-y-4">
            {step === "starting" && (
              <div className="flex items-center gap-3 py-6 text-sm text-slate-600">
                <Spinner className="text-brand-600" />
                Preparing secure payment…
              </div>
            )}

            {step === "payment" && startErrors && !start && (
              <Alert variant="error" title="Payment could not start">
                <p>{startErrors.join(" ")}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => void beginPayment()}
                >
                  Try again
                </Button>
              </Alert>
            )}

            {step === "payment" && start?.clientSecret && (
              <>
                {payError && (
                  <Alert variant="error" title="Payment failed">
                    {payError} You can try again until the hold expires.
                  </Alert>
                )}
                {notice && <Alert variant="info">{notice}</Alert>}
                <PaymentForm
                  clientSecret={start.clientSecret}
                  amountLabel={amountLabel}
                  needsRetry={needsRetry}
                  onBeforeRetry={prepareRetry}
                  onFailed={handleFailed}
                  onPaid={handlePaid}
                />
              </>
            )}

            {step === "confirming" && (
              <div
                className="flex items-center gap-3 py-6 text-sm text-slate-600"
                aria-live="polite"
              >
                <Spinner className="text-brand-600" />
                Payment received. Confirming your booking, this usually takes a
                few seconds…
              </div>
            )}

            {step === "slow" && (
              <Alert variant="warning" title="Confirmation is taking longer than usual">
                <p>
                  Stripe accepted your payment, but the booking is not confirmed
                  yet. You will get a notification as soon as it is. If the
                  booking cannot be confirmed, you are refunded in full
                  automatically.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPollRound((round) => round + 1);
                      setStep("confirming");
                    }}
                  >
                    Check again
                  </Button>
                  <Link
                    href={myBookingsHref(type)}
                    className={buttonClasses("ghost", "sm")}
                  >
                    Go to my bookings
                  </Link>
                </div>
              </Alert>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
