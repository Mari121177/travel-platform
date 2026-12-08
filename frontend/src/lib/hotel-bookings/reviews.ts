import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { Review } from "./types";

/**
 * The logged-in user's review of one reservation, also when a moderator has hidden it
 * (GET /api/hotel-bookings/:id/review, owner only). Returns null when there is none (404).
 */
export async function findReviewForBooking(
  bookingId: string,
  signal?: AbortSignal,
): Promise<Review | null> {
  try {
    return await api.get<Review>(`/hotel-bookings/${bookingId}/review`, { signal });
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}
