import type { Metadata } from "next";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
};

// PAY-01, PAY-02, PAY-03, PAY-04 (Habiba Ahmed)
export default function CheckoutPage() {
  return <CheckoutClient />;
}
