"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";

export type Visibility = "private" | "public";

export interface ItineraryDay {
  _id?: string;
  id?: string;
  dayNumber?: number;
  date?: string;
  cityId?: string;
  notes?: string;
}

export interface Itinerary {
  _id?: string;
  id?: string;
  title: string;
  countries: string[];
  startDate: string;
  visibility: Visibility;
  days?: ItineraryDay[];
  dayCount?: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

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
  dayCount?: number;
  budgetSubtotals?: Record<string, number>;
}

export interface DayDetail extends ItineraryDay {
  cityName?: string;
  activities?: Activity[];
  budgetEntries?: BudgetEntry[];
  transportCosts?: TransportCost[];
}

export interface CurrencyTotals {
  total: number;
  byCategory: Record<string, number>;
}

export interface ItineraryDetail extends Itinerary {
  days?: DayDetail[];
  cityGroups?: CityGroup[];
  budgetTotals?: Record<string, CurrencyTotals>;
}

export function idOf(entity: { _id?: string; id?: string }): string {
  return entity._id ?? entity.id ?? "";
}

export function normalizeList<T>(raw: unknown, page = 1): Paged<T> {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const items = Array.isArray(raw)
    ? (raw as T[])
    : Array.isArray(obj.items)
      ? (obj.items as T[])
      : Array.isArray(obj.data)
        ? (obj.data as T[])
        : [];
  const total = typeof obj.total === "number" ? obj.total : items.length;
  const limit = typeof obj.limit === "number" ? obj.limit : 10;
  const totalPages =
    typeof obj.totalPages === "number"
      ? obj.totalPages
      : Math.max(1, Math.ceil(total / limit));
  return {
    items,
    total,
    page: typeof obj.page === "number" ? obj.page : page,
    limit,
    totalPages,
  };
}

export function formatDate(value?: string): string {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatMoney(amount: number, currency?: string | null): string {
  if (!currency) return amount.toFixed(2);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function humanize(value: string): string {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface Country {
  code: string;
  name: string;
}

export function useCountries() {
  const [countries, setCountries] = useState<Country[]>([]);

  useEffect(() => {
    let alive = true;
    api
      .get<{ data: Country[] } | Country[]>("/reference/countries")
      .then((res) => {
        if (alive) setCountries(Array.isArray(res) ? res : (res.data ?? []));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return { countries };
}