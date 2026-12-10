"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/utils";
import { isValidMongoId } from "@/lib/validation";

type ProviderType = "hotel" | "airline";
type Action = "deactivate" | "reactivate";

interface ProviderOption {
  id: string;
  type: ProviderType;
  name: string;
  code?: string;
  isActive: boolean;
}

interface ProviderResult {
  providerId: string;
  providerType: ProviderType;
  providerName: string;
  isActive: boolean;
  notifiedUsers: number;
}

interface HistoryItem extends ProviderResult {
  at: Date;
}

export function ProvidersClient() {
  const [type, setType] = useState<ProviderType>("hotel");
  const [providerId, setProviderId] = useState("");
  const [idError, setIdError] = useState<string | null>(null);
  const [providers, setProviders] = useState<{
    hotels: ProviderOption[];
    airlines: ProviderOption[];
  } | null>(null);
  const [providersError, setProvidersError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    let active = true;
    api
      .get<{ hotels: ProviderOption[]; airlines: ProviderOption[] }>(
        "/admin/providers",
      )
      .then((result) => {
        if (active) setProviders(result);
      })
      .catch((error) => {
        if (active) setProvidersError(getErrorMessages(error).join(" "));
      });
    return () => {
      active = false;
    };
  }, []);

  function validateId(): boolean {
  const value = providerId.trim();
  if (!value) {
    setIdError("A provider id is required");
    return false;
  }
  if (!isValidMongoId(value)) {
    setIdError("Enter a valid 24-character provider id");
    return false;
  }
  setIdError(null);
  return true;
}

  async function run(action: Action) {
    setLoading(true);
    setErrors([]);
    setNotice(null);
    try {
      const result = await api.patch<ProviderResult>(
        `/admin/providers/${type}/${providerId.trim()}/${action}`,
      );
      setNotice(
        `${result.providerName} (${result.providerType}) was ${
          result.isActive ? "reactivated" : "deactivated"
        }. ${result.notifiedUsers} ${
          result.notifiedUsers === 1 ? "user was" : "users were"
        } notified.`,
      );
      setHistory((prev) => [{ ...result, at: new Date() }, ...prev].slice(0, 10));
    } catch (error) {
      setErrors(getErrorMessages(error));
    } finally {
      setConfirmOpen(false);
      setLoading(false);
    }
  }

  function handleDeactivate() {
    if (validateId()) setConfirmOpen(true);
  }

  function handleReactivate() {
    if (validateId()) void run("reactivate");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Providers"
        eyebrow="Administration"
        description="Deactivate or reactivate a hotel or an airline. A deactivated provider is hidden from search and cannot be booked; existing confirmed bookings stay valid."
      />

      {notice && (
        <Alert variant="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {errors.length > 0 && (
        <Alert
          variant="error"
          title="Could not update the provider"
          onDismiss={() => setErrors([])}
        >
          <ul className="list-disc space-y-1 pl-4">
            {errors.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="card-surface space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          <Select
            label="Provider type"
            value={type}
            onChange={(event) => {
              setType(event.target.value as ProviderType);
              setProviderId("");
              setIdError(null);
            }}
          >
            <option value="hotel">Hotel</option>
            <option value="airline">Airline</option>
          </Select>
          <Select
            label={type === "hotel" ? "Hotel (required)" : "Airline (required)"}
            value={providerId}
            onChange={(event) => {
              setProviderId(event.target.value);
              setIdError(null);
            }}
            error={idError ?? undefined}
          >
            <option value="">Select a provider…</option>
            {(type === "hotel" ? providers?.hotels : providers?.airlines)?.map(
              (provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                  {provider.code ? ` (${provider.code})` : ""}
                  {provider.isActive ? "" : " — deactivated"}
                </option>
              ),
            )}
          </Select>
        </div>
        {providersError && (
          <p role="alert" className="text-sm text-red-600">
            Could not load providers: {providersError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="danger"
            onClick={handleDeactivate}
            disabled={loading}
          >
            Deactivate
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReactivate}
            loading={loading && !confirmOpen}
            disabled={loading}
          >
            Reactivate
          </Button>
        </div>
      </div>

      {history.length > 0 && (
        <div className="card-surface overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-base font-semibold text-ink">
              Changes made in this session
            </h2>
          </div>
          <ul className="divide-y divide-line">
            {history.map((item, index) => (
              <li
                key={`${item.providerId}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-ink">{item.providerName}</p>
                  <p className="text-xs text-slate-500">
                    {item.providerType} · {item.notifiedUsers} notified ·{" "}
                    {formatDateTime(item.at)}
                  </p>
                </div>
                <Badge variant={item.isActive ? "success" : "danger"}>
                  {item.isActive ? "Reactivated" : "Deactivated"}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void run("deactivate")}
        title={`Deactivate this ${type}?`}
        description="It will be hidden from search and cannot be booked. Existing confirmed bookings stay valid, and the affected users and moderators are notified."
        confirmLabel="Deactivate"
        loading={loading}
      />
    </div>
  );
}