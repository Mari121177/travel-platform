import { isValidMongoId } from "@/lib/validation";
import { todayUtc } from "./format";

export interface BookingParams {
  hotelId: string;
  roomIds: string[];
  checkIn: string;
  checkOut: string;
  guests: number | null;
}

export type ParamsResult =
  | { ok: true; value: BookingParams }
  | { ok: false; errors: string[] };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ROOMS = 10; // the backend accepts up to 10 rooms per reservation

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Validates the link used by the hotel page:
 * /hotel-bookings/new?hotelId=...&roomIds=id1,id2&checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=2
 */
export function parseBookingParams(raw: {
  hotelId?: string;
  roomIds?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
}): ParamsResult {
  const errors: string[] = [];

  const hotelId = (raw.hotelId ?? "").trim().toLowerCase();
  if (!isValidMongoId(hotelId)) errors.push("The hotel in this link is missing or not valid.");

  const roomIds = [
    ...new Set(
      (raw.roomIds ?? "")
        .split(",")
        .map((id) => id.trim().toLowerCase())
        .filter((id) => id.length > 0),
    ),
  ];
  if (roomIds.length === 0) {
    errors.push("No rooms were selected.");
  } else if (roomIds.length > MAX_ROOMS) {
    errors.push(`You can book at most ${MAX_ROOMS} rooms at once.`);
  } else if (roomIds.some((id) => !isValidMongoId(id))) {
    errors.push("One of the selected rooms is not valid.");
  }

  const checkIn = (raw.checkIn ?? "").trim();
  const checkOut = (raw.checkOut ?? "").trim();
  if (!isRealDate(checkIn) || !isRealDate(checkOut)) {
    errors.push("The stay dates must be valid dates (YYYY-MM-DD).");
  } else {
    if (checkOut <= checkIn) errors.push("Check-out must be after check-in.");
    if (checkIn < todayUtc()) errors.push("Check-in cannot be in the past.");
  }

  const guestsNumber = Number.parseInt(raw.guests ?? "", 10);
  const guests =
    Number.isInteger(guestsNumber) && guestsNumber >= 1 && guestsNumber <= 100
      ? guestsNumber
      : null;

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { hotelId, roomIds, checkIn, checkOut, guests } };
}
