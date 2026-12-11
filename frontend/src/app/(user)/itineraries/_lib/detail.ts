import type { Itinerary, ItineraryDay } from "./types";

export interface Activity {
  _id?: string;
  id?: string;
  name: string;
  description?: string;
  time?: string | null;
  cost?: number | null;
  currency?: string | null;
  images?: string[];
}

export interface BudgetEntry {
  _id?: string;
  id?: string;
  category: string;
  amount: number;
  currency: string;
}

export interface TransportCost {
  _id?: string;
  id?: string;
  mode: string;
  fromCityId?: string;
  toCityId?: string;
  fromCityName?: string;
  toCityName?: string;
  amount: number;
  currency: string;
}

export interface CityGroup {
  cityId: string;
  cityName?: string;
  startDay: number;
  endDay: number;
  startDate?: string;
  endDate?: string;
  dayCount: number;
  budgetSubtotals?: Record<string, number>;
  convertedSubtotal?: number;
}

export interface DayDetail extends ItineraryDay {
  cityName?: string;
  activities?: Activity[];
  budgetEntries?: BudgetEntry[];
  transportCosts?: TransportCost[];
}

export interface ItineraryDetail extends Itinerary {
  ownerId?: string;
  days?: DayDetail[];
  cityGroups?: CityGroup[];
  clonedFrom?: {
    itineraryId?: string;
    authorId?: string;
    authorName?: string;
  } | null;
}

export interface DayBudgetTotal {
  dayId?: string;
  dayNumber: number;
  date?: string;
  cityId?: string;
  total?: number;
  byCategory?: Record<string, number>;
}

export interface BudgetSummary {
  total?: number;
  currency?: string;
  preferredCurrency?: string;
  byCategory?: unknown;
  byDay?: DayBudgetTotal[];
  rateDate?: string;
  ratesStale?: boolean;
  [key: string]: unknown;
}

export function formatMoney(amount: number, currency?: string | null): string {
  if (!currency) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function humanize(value: string): string {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.total === "number") return record.total;
    if (typeof record.amount === "number") return record.amount;
  }
  return null;
}

/** Turns an object or array summary block into simple label/amount rows. */
export function toRows(value: unknown): { label: string; amount: number }[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as Record<string, unknown>;
      const label = String(
        record.category ?? record.label ?? record.name ?? record.day ?? "",
      );
      const amount = readNumber(record);
      return label && amount !== null ? [{ label, amount }] : [];
    });
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([label, raw]) => {
        const amount = readNumber(raw);
        return amount !== null ? [{ label, amount }] : [];
      },
    );
  }
  return [];
}