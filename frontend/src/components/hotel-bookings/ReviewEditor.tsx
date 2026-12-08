"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { api } from "@/lib/api/client";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { formatStayDate, plural } from "@/lib/hotel-bookings/format";
import { findReviewForBooking } from "@/lib/hotel-bookings/reviews";
import type { HotelBooking, Review } from "@/lib/hotel-bookings/types";
import { useRemote } from "@/lib/hotel-bookings/useRemote";
import { buttonClasses } from "@/lib/ui";
import { formatDateTime } from "@/lib/utils";
import { StarInput } from "./StarRating";

const MAX_COMMENT = 1000;

/** Create, edit or delete the review of one completed stay (HTL-23). */
export function ReviewEditor({ bookingId }: { bookingId: string }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const booking = await api.get<HotelBooking>(`/hotel-bookings/${bookingId}`, { signal });
      const review =
        booking.status === "Completed"
          ? await findReviewForBooking(booking._id, signal)
          : null;
      return { booking, review };
    },
    [bookingId],
  );
  const { state, reload } = useRemote(load);
  const [notice, setNotice] = useState<string | null>(null);

  const toList = (
    <Link href="/reviews" className={buttonClasses("outline", "md")}>
      My stays
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="space-y-4" aria-busy="true">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (state.status === "error") {
    const notFound = state.error instanceof ApiError && state.error.isNotFound;
    return (
      <ErrorState
        title={notFound ? "Reservation not found" : undefined}
        messages={getErrorMessages(state.error)}
        onRetry={notFound ? undefined : reload}
        action={toList}
      />
    );
  }

  const { booking, review } = state.data;
  return (
    <div className="space-y-4">
      {notice && (
        <Alert variant="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{booking.hotelName}</CardTitle>
          <p className="text-sm text-slate-500">
            {formatStayDate(booking.checkIn)} to {formatStayDate(booking.checkOut)} ·{" "}
            {plural(booking.nights, "night")}
            {booking.reference ? ` · Reference ${booking.reference}` : ""}
          </p>
        </CardHeader>
        <div className="flex flex-wrap gap-2 px-5 py-4 sm:px-6">
          <Link href={`/hotel-bookings/${booking._id}`} className={buttonClasses("outline", "sm")}>
            View reservation
          </Link>
          {toList}
        </div>
      </Card>

      {booking.status !== "Completed" ? (
        <Alert variant="info" title="You can review this stay after check-out">
          Reviews open once the check-out date ({formatStayDate(booking.checkOut)}) has passed
          {booking.status === "Confirmed" ? "." : ", and only for stays that were completed."}
        </Alert>
      ) : (
        <ReviewForm
          key={review?._id ?? "new"}
          booking={booking}
          review={review}
          onNotice={setNotice}
          onChanged={reload}
        />
      )}
    </div>
  );
}

// ---------------- form ----------------

interface ReviewFormProps {
  booking: HotelBooking;
  review: Review | null;
  onNotice: (message: string | null) => void;
  onChanged: () => void;
}

function ReviewForm({ booking, review, onNotice, onChanged }: ReviewFormProps) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const trimmed = comment.trim();
  const unchanged = review !== null && rating === review.rating && trimmed === (review.comment ?? "").trim();

  async function save() {
    setErrors(null);
    if (rating < 1) {
      setRatingError("Choose a rating from 1 to 5 stars.");
      return;
    }
    setRatingError(null);
    setSaving(true);
    try {
      if (review) {
        await api.patch<Review>(`/reviews/${review._id}`, { rating, comment: trimmed });
        onNotice("Your review was updated.");
      } else {
        await api.post<Review>(`/hotel-bookings/${booking._id}/review`, {
          rating,
          ...(trimmed ? { comment: trimmed } : {}),
        });
        onNotice("Thank you! Your review was published.");
      }
      onChanged();
    } catch (error) {
      const conflict = error instanceof ApiError && error.isConflict;
      setErrors(
        conflict
          ? ["This stay already has a review. Reload the page to see it."]
          : getErrorMessages(error),
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!review) return;
    setDeleting(true);
    try {
      await api.delete<{ deleted: boolean }>(`/reviews/${review._id}`);
      setDeleteOpen(false);
      onNotice("Your review was deleted.");
      onChanged();
    } catch (error) {
      setDeleteOpen(false);
      setErrors(getErrorMessages(error));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{review ? "Your review" : "Rate your stay"}</CardTitle>
        {review?.createdAt && (
          <p className="text-sm text-slate-500">
            Posted {formatDateTime(review.createdAt)}
            {review.updatedAt && review.updatedAt !== review.createdAt
              ? ` · edited ${formatDateTime(review.updatedAt)}`
              : ""}
          </p>
        )}
      </CardHeader>
      <div className="space-y-5 px-5 py-5 sm:px-6">
        {review?.isHidden && (
          <Alert variant="warning" title="Your review is hidden">
            A moderator has hidden this review, so only you and the administrators can see it. You can
            still edit or delete it.
          </Alert>
        )}

        <StarInput
          label="Your rating"
          value={rating}
          onChange={(value) => {
            setRating(value);
            setRatingError(null);
          }}
          error={ratingError}
          disabled={saving}
        />

        <Textarea
          label="Your review"
          optional
          rows={5}
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          hint={`${comment.length} / ${MAX_COMMENT} characters`}
          disabled={saving}
        />

        {errors && (
          <Alert variant="error" onDismiss={() => setErrors(null)}>
            {errors.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button loading={saving} disabled={unchanged} onClick={save}>
            {review ? "Save changes" : "Submit review"}
          </Button>
          {review && (
            <Button variant="danger" disabled={saving} onClick={() => setDeleteOpen(true)}>
              Delete review
            </Button>
          )}
        </div>

        {review?.reply && (
          <div className="rounded-xl border border-line bg-brand-50/40 p-4">
            <p className="text-sm font-semibold text-ink">Reply from the hotel</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{review.reply}</p>
            {review.repliedAt && (
              <p className="mt-2 text-xs text-slate-500">{formatDateTime(review.repliedAt)}</p>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        title="Delete your review?"
        description="Your rating is removed from the hotel average. You can write a new review for this stay afterwards."
        confirmLabel="Delete review"
        cancelLabel="Keep review"
        variant="danger"
        loading={deleting}
      />
    </Card>
  );
}
