import { api } from "@/lib/api/client";
import type { Review, ReviewsPage } from "./types";

const MAX_PAGES = 10; // looks at the newest 100 reviews of the hotel

/**
 * The backend has no "my review of this reservation" endpoint, so this looks for it in the
 * hotel's public review list (newest first). A review hidden by a moderator is not in that list.
 * Returns null when no review of this reservation is found.
 */
export async function findReviewForBooking(
  hotelId: string,
  bookingId: string,
  signal?: AbortSignal,
): Promise<Review | null> {
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await api.get<ReviewsPage>(`/hotels/${hotelId}/reviews`, {
      query: { page },
      signal,
    });
    const found = result.data.find((review) => review.bookingId === bookingId);
    if (found) return found;
    if (page * result.limit >= result.total) return null;
  }
  return null;
}
