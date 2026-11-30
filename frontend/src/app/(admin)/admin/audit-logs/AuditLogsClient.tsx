"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import type { Paginated } from "@/lib/types";
import { formatDateTime, truncate } from "@/lib/utils";
import { isValidMongoId } from "@/lib/validation";

interface AuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

// the action values the backend accepts for filtering (backend/src/admin/audit-action.ts)
const ACTIONS: { value: string; label: string; variant: BadgeVariant }[] = [
  { value: "SUSPEND_ACCOUNT", label: "Suspend account", variant: "danger" },
  { value: "REACTIVATE_ACCOUNT", label: "Reactivate account", variant: "success" },
  { value: "RESET_PASSWORD", label: "Reset password", variant: "warning" },
  { value: "CREATE_MODERATOR", label: "Create moderator", variant: "brand" },
  { value: "DEACTIVATE_PROVIDER", label: "Deactivate provider", variant: "danger" },
  { value: "REACTIVATE_PROVIDER", label: "Reactivate provider", variant: "success" },
  { value: "DISMISS_REPORT", label: "Dismiss report", variant: "neutral" },
  { value: "HIDE_CONTENT", label: "Hide content", variant: "warning" },
  { value: "DELETE_CONTENT", label: "Delete content", variant: "danger" },
];

function describeDetails(details: Record<string, unknown> | null): string {
  const entries = Object.entries(details ?? {});
  if (entries.length === 0) return "—";
  return entries
    .map(
      ([key, value]) =>
        `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`,
    )
    .join(", ");
}

export function AuditLogsClient() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [targetId, setTargetId] = useState("");
  const [targetError, setTargetError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<Paginated<AuditLog> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setErrors([]);
      try {
        const result = await api.get<Paginated<AuditLog>>("/admin/audit-logs", {
          query: {
            action: action || undefined,
            targetId: targetId || undefined,
            page,
          },
          signal: controller.signal,
        });
        if (active) {
          setData(result);
          if (result.totalPages > 0 && page > result.totalPages) {
            setPage(result.totalPages);
          }
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setErrors(getErrorMessages(error));
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [page, action, targetId, reloadKey]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const value = targetInput.trim();
    if (value && !isValidMongoId(value)) {
      setTargetError("Enter a valid 24-character id");
      return;
    }
    setTargetError(null);
    setTargetId(value);
    setPage(1);
  }

  function clearFilters() {
    setAction("");
    setTargetInput("");
    setTargetId("");
    setTargetError(null);
    setPage(1);
  }

  const logs = data?.items ?? [];
  const hasFilters = Boolean(action || targetId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        eyebrow="Administration"
        description="Every admin action, newest first. Filter by action or by the id of what it was done to."
        actions={
          <Badge variant="neutral">
            {data ? `${data.total} entries` : "Loading…"}
          </Badge>
        }
      />

      <form
        onSubmit={handleSearch}
        className="card-surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[220px_1fr_auto]"
      >
        <Select
          aria-label="Filter by action"
          placeholder="All actions"
          value={action}
          onChange={(event) => {
            setAction(event.target.value);
            setPage(1);
          }}
        >
          {ACTIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
        <Input
          aria-label="Filter by target id"
          placeholder="Target id (24 characters)"
          value={targetInput}
          onChange={(event) => setTargetInput(event.target.value)}
          error={targetError}
          maxLength={24}
        />
        <div className="flex items-start gap-2">
          <Button type="submit">Search</Button>
          {hasFilters && (
            <Button type="button" variant="outline" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>
      </form>

      <div className="card-surface overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Admin activity</h2>
            <p className="text-sm text-slate-500">Newest first, 10 per page.</p>
          </div>
          {loading && data && (
            <span className="text-xs font-medium text-slate-400">Updating…</span>
          )}
        </div>

        {loading && !data ? (
          <TableSkeleton rows={6} columns={5} />
        ) : errors.length > 0 ? (
          <div className="p-5">
            <ErrorState
              title="Could not load the audit logs"
              messages={errors}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No audit entries found"
              description={
                hasFilters
                  ? "Try a different action or target id."
                  : "Admin actions will appear here as they happen."
              }
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <Table>
            <THead>
              <Tr>
                <Th>When</Th>
                <Th>Admin</Th>
                <Th>Action</Th>
                <Th>Target</Th>
                <Th>Details</Th>
              </Tr>
            </THead>
            <TBody>
              {logs.map((log) => {
                const meta = ACTIONS.find((item) => item.value === log.action);
                const details = describeDetails(log.details);
                return (
                  <Tr key={log.id}>
                    <Td className="whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </Td>
                    <Td>{log.adminEmail}</Td>
                    <Td>
                      <Badge variant={meta?.variant ?? "neutral"}>
                        {meta?.label ?? log.action}
                      </Badge>
                    </Td>
                    <Td>
                      <p className="font-medium text-ink">
                        {log.targetLabel ?? log.targetId}
                      </p>
                      <p className="text-xs text-slate-500">{log.targetType}</p>
                    </Td>
                    <Td className="max-w-xs text-xs text-slate-500" title={details}>
                      {truncate(details, 80)}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}

        {data && data.totalPages > 1 && (
          <div className="border-t border-line px-5 py-4">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onPageChange={setPage}
              disabled={loading}
            />
          </div>
        )}
      </div>
    </div>
  );
}