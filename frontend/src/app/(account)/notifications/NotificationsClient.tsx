"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NOTIFICATIONS_UPDATED_EVENT } from "@/components/layout/NotificationBell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Bell, Check } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api/client";
import { getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { cn, formatDateTime } from "@/lib/utils";
import {
  iconColor,
  notificationLink,
  timeAgo,
  typeStyle,
  type NotificationItem,
  type NotificationPage,
} from "./_lib/notifications";

type Filter = "all" | "unread";

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
];

/** Tells the bell in the top bar to refresh its unread badge. */
function notifyBell() {
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
}

function ListSkeleton() {
  return (
    <ul className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <li key={index} className="flex gap-3 px-4 py-4 sm:px-5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** GEN-01 (list, unread count, mark as read) and GEN-05 (10 per page). */
export function NotificationsClient() {
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NotificationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<string[] | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Keep "5 min ago" labels fresh.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadErrors(null);
    api
      .get<NotificationPage>("/notifications", {
        query: { page, unreadOnly: filter === "unread" ? true : undefined },
        signal: controller.signal,
      })
      .then((result) => {
        // The page can become empty after marking items as read: step back.
        if (result.items.length === 0 && page > 1) {
          const target = Math.max(1, Math.min(result.totalPages, page - 1));
          if (target !== page) {
            setPage(target);
            return;
          }
        }
        setData(result);
        setNow(Date.now());
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLoadErrors(getErrorMessages(err));
        setLoading(false);
      });
    return () => controller.abort();
  }, [filter, page, reloadKey]);

  function changeFilter(next: Filter) {
    if (next === filter) return;
    setFilter(next);
    setPage(1);
  }

  function changePage(next: number) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function markLocally(id: string) {
    setData((current) =>
      current
        ? {
            ...current,
            unreadCount: Math.max(0, current.unreadCount - 1),
            items: current.items.map((item) =>
              item._id === id
                ? { ...item, isRead: true, readAt: new Date().toISOString() }
                : item,
            ),
          }
        : current,
    );
  }

  async function markRead(item: NotificationItem) {
    setBusyId(item._id);
    setActionError(null);
    try {
      await api.patch(`/notifications/${encodeURIComponent(item._id)}/read`);
      notifyBell();
      if (filter === "unread") setReloadKey((key) => key + 1);
      else markLocally(item._id);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    setActionError(null);
    try {
      await api.patch<{ updated: number }>("/notifications/read-all");
      notifyBell();
      setPage(1);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  }

  // Opening a notification's link also marks it as read (without waiting).
  function openLink(item: NotificationItem) {
    if (item.isRead) return;
    void api
      .patch(`/notifications/${encodeURIComponent(item._id)}/read`)
      .then(notifyBell)
      .catch(() => undefined);
  }

  const unreadCount = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Booking confirmations, cancellations, refunds, flight changes and account updates."
        actions={
          <Button
            variant="outline"
            onClick={markAllRead}
            loading={markingAll}
            disabled={unreadCount === 0 || loading}
          >
            <Check className="h-4 w-4" />
            Mark all as read
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter notifications"
          className="inline-flex rounded-xl border border-line bg-white p-1"
        >
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => changeFilter(option.value)}
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                filter === option.value
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              {option.label}
              {option.value === "unread" && unreadCount > 0 && (
                <span className="ml-1.5 tabular-nums">({unreadCount})</span>
              )}
            </button>
          ))}
        </div>
        {data && data.total > 0 && (
          <p className="text-sm text-slate-500">
            {data.total} {filter === "unread" ? "unread" : "total"}
          </p>
        )}
      </div>

      {actionError && (
        <Alert variant="error" onDismiss={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      {loadErrors ? (
        <ErrorState
          title="Could not load your notifications"
          messages={loadErrors}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : loading && !data ? (
        <Card>
          <ListSkeleton />
        </Card>
      ) : items.length === 0 ? (
        filter === "unread" ? (
          <EmptyState
            icon={<Check className="h-6 w-6" />}
            title="You're all caught up"
            description="You have no unread notifications."
            action={
              <Button variant="outline" onClick={() => changeFilter("all")}>
                Show all notifications
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications yet"
            description="Booking confirmations, cancellations, refunds and flight changes will show up here."
          />
        )
      ) : (
        <Card className={cn("overflow-hidden", loading && "opacity-60")}>
          <ul className="divide-y divide-line" aria-busy={loading || undefined}>
            {items.map((item) => {
              const style = typeStyle(item.type);
              const Icon = style.icon;
              const link = notificationLink(item);
              return (
                <li
                  key={item._id}
                  className={cn(
                    "flex gap-3 px-4 py-4 sm:gap-4 sm:px-5",
                    !item.isRead && "bg-brand-50/60",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                      iconColor(style.variant),
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={style.variant}>{style.label}</Badge>
                      {!item.isRead && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                          <span
                            className="h-2 w-2 rounded-full bg-brand-600"
                            aria-hidden="true"
                          />
                          New
                        </span>
                      )}
                      <time
                        dateTime={item.createdAt}
                        title={formatDateTime(item.createdAt)}
                        className="ml-auto text-xs text-slate-500"
                      >
                        {timeAgo(item.createdAt, now)}
                      </time>
                    </div>
                    <p
                      className={cn(
                        "mt-1.5 break-words text-sm leading-6",
                        item.isRead ? "text-slate-600" : "font-medium text-ink",
                      )}
                    >
                      {item.message}
                    </p>
                    {(link || !item.isRead) && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                        {link && (
                          <Link
                            href={link.href}
                            onClick={() => openLink(item)}
                            className="text-sm font-semibold text-brand-700 hover:underline"
                          >
                            {link.label} →
                          </Link>
                        )}
                        {!item.isRead && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void markRead(item)}
                            loading={busyId === item._id}
                            className="-ml-3"
                          >
                            Mark as read
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          onPageChange={changePage}
          disabled={loading}
        />
      )}
    </div>
  );
}
