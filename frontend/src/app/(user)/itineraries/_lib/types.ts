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
  updatedAt?: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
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