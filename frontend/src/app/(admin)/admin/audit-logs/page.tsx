import type { Metadata } from "next";
import { AuditLogsClient } from "./AuditLogsClient";

export const metadata: Metadata = {
  title: "Audit logs",
};

export default function AdminAuditLogsPage() {
  return <AuditLogsClient />;
}