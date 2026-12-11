import type { Metadata } from "next";
import { ProvidersClient } from "./ProvidersClient";

export const metadata: Metadata = {
  title: "Providers",
};

export default function AdminProvidersPage() {
  return <ProvidersClient />;
}