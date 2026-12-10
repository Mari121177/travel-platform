import type { FlightResult } from "@/app/(public)/flights/types";

// Response shapes for GET /itineraries/:id/hotels and /flights (ITN-25, ITN-26).
// Swagger does not describe the bodies, so these helpers read them defensively.

type Rec = Record<string, unknown>;

function rec(value: unknown): Rec | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Rec)
    : null;
}
function str(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}
function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
function firstArray(...values: unknown[]): unknown[] | null {
  for (const value of values) if (Array.isArray(value)) return value;
  return null;
}

// ---------- Hotels per city group ----------

export interface HotelOption {
  id: string;
  name: string;
  address?: string;
  starClass?: number;
  ratingAvg?: number;
  ratingCount?: number;
  pricePerNight?: number;
  nights?: number;
  freeRooms?: number;
}

export interface HotelGroup {
  key: string;
  cityId?: string;
  cityName?: string;
  checkIn?: string;
  checkOut?: string;
  hotels: HotelOption[];
}

function toHotel(raw: unknown): HotelOption | null {
  const outer = rec(raw);
  if (!outer) return null;
  const hotel = rec(outer.hotel) ?? outer;
  const id = str(hotel.hotelId) ?? str(hotel._id) ?? str(hotel.id) ?? str(outer.hotelId);
  const name = str(hotel.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    address: str(hotel.address),
    starClass: num(hotel.starClass),
    ratingAvg: num(hotel.ratingAvg),
    ratingCount: num(hotel.ratingCount),
    pricePerNight:
      num(outer.cheapestPricePerNight) ??
      num(hotel.cheapestPricePerNight) ??
      num(outer.pricePerNight),
    nights: num(outer.nights) ?? num(hotel.nights),
    freeRooms: num(outer.freeRooms) ?? num(hotel.freeRooms),
  };
}

export function normalizeHotelGroups(raw: unknown): HotelGroup[] {
  const root = rec(raw);
  const list = Array.isArray(raw)
    ? raw
    : (firstArray(root?.groups, root?.cityGroups, root?.data, root?.items, root?.results) ?? []);

  const groups: HotelGroup[] = [];
  list.forEach((entry, index) => {
    const g = rec(entry);
    if (!g) return;
    const hotelsRaw = firstArray(g.hotels, g.data, g.items, g.results);
    if (!hotelsRaw) return;
    const city = rec(g.city);
    groups.push({
      key: `${str(g.cityId) ?? "group"}-${index}`,
      cityId: str(g.cityId) ?? str(city?.cityId),
      cityName: str(g.cityName) ?? str(city?.name),
      checkIn: str(g.startDate) ?? str(g.checkIn) ?? str(g.from),
      checkOut: str(g.endDate) ?? str(g.checkOut) ?? str(g.to),
      hotels: hotelsRaw.map(toHotel).filter((h): h is HotelOption => h !== null),
    });
  });

  // A flat list of hotels with no grouping
  if (groups.length === 0 && list.length > 0) {
    const flat = list.map(toHotel).filter((h): h is HotelOption => h !== null);
    if (flat.length > 0) groups.push({ key: "all", hotels: flat });
  }
  return groups;
}

// ---------- Flights ----------

export interface FlightLeg {
  items: FlightResult[];
  total: number;
  page: number;
  totalPages: number;
}

export interface FlightsResult {
  outbound: FlightLeg;
  returnLeg?: FlightLeg;
  message?: string;
  destinationAirport?: string;
  destinationAirports?: { iataCode: string; name?: string; timeZone?: string }[];
}

function airport(value: unknown) {
  const r = rec(value);
  return {
    iataCode: str(r?.iataCode) ?? "",
    name: str(r?.name) ?? "",
    timeZone: str(r?.timeZone) ?? "",
  };
}

function toFlight(raw: unknown): FlightResult | null {
  const r = rec(raw);
  if (!r) return null;
  const id = str(r.id) ?? str(r._id) ?? str(r.flightId);
  const flightNumber = str(r.flightNumber);
  if (!id || !flightNumber) return null;

  const cabins = (Array.isArray(r.cabins) ? r.cabins : []).flatMap((c) => {
    const cabin = rec(c);
    const name = str(cabin?.cabin);
    if (!cabin || !name) return [];
    return [
      {
        cabin: name as FlightResult["cabins"][number]["cabin"],
        fare: num(cabin.fare) ?? num(cabin.price) ?? 0,
        totalPrice: num(cabin.totalPrice) ?? num(cabin.price) ?? 0,
        seatsAvailable: num(cabin.seatsAvailable) ?? num(cabin.seatsRemaining) ?? 0,
      },
    ];
  });
  const airline = rec(r.airline);
  const departure = str(r.departureLocal) ?? str(r.departureTime) ?? "";
  const arrival = str(r.arrivalLocal) ?? str(r.arrivalTime) ?? "";

  return {
    id,
    flightNumber,
    airline: { id: str(airline?.id) ?? "", name: str(airline?.name) ?? "" },
    origin: airport(r.origin),
    destination: airport(r.destination),
    departureTime: str(r.departureTime) ?? departure,
    arrivalTime: str(r.arrivalTime) ?? arrival,
    departureLocal: departure,
    arrivalLocal: arrival,
    durationMinutes: num(r.durationMinutes) ?? 0,
    price: num(r.price) ?? (cabins.length ? Math.min(...cabins.map((c) => c.fare)) : 0),
    cabins,
  };
}

function toLeg(raw: unknown): FlightLeg {
  const r = rec(raw);
  const list = Array.isArray(raw)
    ? raw
    : (firstArray(r?.data, r?.items, r?.results) ?? []);
  const items = list.map(toFlight).filter((f): f is FlightResult => f !== null);
  const total = num(r?.total) ?? items.length;
  const pageSize = num(r?.pageSize) ?? num(r?.limit) ?? 10;
  return {
    items,
    total,
    page: num(r?.page) ?? 1,
    totalPages: num(r?.totalPages) ?? Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function normalizeFlights(raw: unknown): FlightsResult {
  const r = rec(raw);
  const hasLegs = r && (r.outbound !== undefined || r.return !== undefined);
  return {
    outbound: toLeg(hasLegs ? r.outbound : raw),
    returnLeg: hasLegs && r.return !== undefined ? toLeg(r.return) : undefined,
    message: str(r?.message),
    destinationAirport: str(r?.destinationAirport),
    destinationAirports: Array.isArray(r?.destinationAirports)
      ? r.destinationAirports
          .map(airport)
          .filter((a) => a.iataCode)
      : undefined,
  };
}
