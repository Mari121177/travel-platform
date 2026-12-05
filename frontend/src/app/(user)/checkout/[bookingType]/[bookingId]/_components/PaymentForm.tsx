"use client";

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Appearance } from "@stripe/stripe-js";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Info, ShieldCheck } from "@/components/ui/icons";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

// Loaded once, outside render, as Stripe recommends.
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

const isTestKey = publishableKey.startsWith("pk_test_");

// The Payment Element renders inside Stripe's own iframe, so it cannot use
// the Tailwind tokens. These values mirror brand-600 and the card radius.
const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#7C1E8B",
    borderRadius: "12px",
  },
};

export interface PaymentFormProps {
  clientSecret: string;
  amountLabel: string;
  /** Last attempt failed: call the backend retry before confirming again. */
  needsRetry: boolean;
  /** Returns true when the current form can be confirmed again. */
  onBeforeRetry: () => Promise<boolean>;
  onFailed: (message: string) => void;
  /** Stripe accepted the payment; the webhook confirms the booking. */
  onPaid: () => void;
  disabled?: boolean;
}

/** PAY-01: card details go straight to Stripe and never reach our backend. */
export function PaymentForm(props: PaymentFormProps) {
  if (!stripePromise) {
    return (
      <Alert variant="error" title="Card payments are not set up">
        The Stripe publishable key is missing. Add
        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY to frontend/.env.local and restart
        the frontend.
      </Alert>
    );
  }

  return (
    <Elements
      // A new client secret needs a fresh Elements instance.
      key={props.clientSecret}
      stripe={stripePromise}
      options={{ clientSecret: props.clientSecret, appearance }}
    >
      <CardForm {...props} />
    </Elements>
  );
}

function CardForm({
  amountLabel,
  needsRetry,
  onBeforeRetry,
  onFailed,
  onPaid,
  disabled = false,
}: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || submitting) return;
    setSubmitting(true);

    try {
      if (needsRetry && !(await onBeforeRetry())) {
        setSubmitting(false);
        return;
      }

      const result = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: window.location.href },
      });

      if (result.error) {
        // Incomplete card details are already shown inside the card field.
        const inline =
          result.error.type === "validation_error" ||
          (result.error.code ?? "").startsWith("incomplete");
        if (!inline) {
          onFailed(
            result.error.message ?? "Your payment could not be processed.",
          );
        }
        setSubmitting(false);
        return;
      }

      const status = result.paymentIntent.status;
      if (status === "succeeded" || status === "processing") {
        onPaid();
        return;
      }

      onFailed("Your payment was not completed. Please try again.");
      setSubmitting(false);
    } catch {
      onFailed("We could not reach the payment service. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement
        options={{ layout: "tabs" }}
        onReady={() => setReady(true)}
        onChange={(event) => setComplete(event.complete)}
      />

      {isTestKey && (
        <p className="flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <span>
            Test mode: pay with 4242 4242 4242 4242, any future date and any
            CVC. Use 4000 0000 0000 0002 to see a declined card.
          </span>
        </p>
      )}

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={submitting}
        disabled={!stripe || !elements || !ready || !complete || disabled}
      >
        {needsRetry ? `Try again: pay ${amountLabel}` : `Pay ${amountLabel}`}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5" />
        Payments are processed securely by Stripe.
      </p>
    </form>
  );
}
