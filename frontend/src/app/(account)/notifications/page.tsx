import type { Metadata } from "next";
import { NotificationsClient } from "./NotificationsClient";

export const metadata: Metadata = {
  title: "Notifications",
};

// GEN-01, GEN-05 (Habiba Ahmed)
export default function NotificationsPage() {
  return <NotificationsClient />;
}
