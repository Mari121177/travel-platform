// GET /flights/:id returns times in each airport's own local time (GEN-06),
// e.g. "2026-12-20T12:30:00+04:00". Slice the text instead of using new Date(),
// which would convert to the browser's time zone.
export interface FlightTimes {
  departureLocal: string;
  arrivalLocal: string;
  origin: { timeZone: string };
  destination: { timeZone: string };
  extraBaggage?: { pricePerBag?: number | null; maxExtraBags: number };
}

export function formatLocal(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}