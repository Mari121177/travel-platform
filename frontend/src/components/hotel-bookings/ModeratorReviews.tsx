"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { api } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatDate } from "@/lib/utils";

interface Review {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reply?: string;
  author?: { name?: string };
}

interface ReviewsResponse {
  data: Review[];
  total: number;
  page: number;
  limit: number;
}

/** HTL-26: a hotel moderator reads their hotel's reviews and replies to them. */
export function ModeratorReviews() {
  const { user, status } = useAuth();
  const hotelId = user?.assignedProviderId ?? null;

  if (status === "loading") {
    return <CardSkeleton />;
  }
  if (!hotelId) {
    return (
      <ErrorState
        title="No hotel is assigned to your account"
        message="Ask an administrator to link your moderator account to a hotel."
      />
    );
  }
  return <ReviewsList hotelId={hotelId} />;
}

function ReviewsList({ hotelId }: { hotelId: string }) {
  const [page, setPage] = useState(1);
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrors(null);
    api
      .get<ReviewsResponse>(`/hotels/${hotelId}/reviews`, { query: { page } })
      .then((result) => {
        if (!active) return;
        setReviews(result.data);
        setTotalPages(Math.max(1, Math.ceil(result.total / result.limit)));
      })
      .catch((error) => {
        if (active) setErrors(getErrorMessages(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hotelId, page, reloadKey]);

  function startReply(review: Review) {
    setEditing(review._id);
    setDraft(review.reply ?? "");
    setSaveError(null);
  }

  async function saveReply(reviewId: string) {
    if (draft.trim().length === 0) {
      setSaveError("Write a reply first.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await api.patch(`/reviews/${reviewId}/reply`, { reply: draft.trim() });
      setEditing(null);
      setDraft("");
      setReloadKey((key) => key + 1);
    } catch (error) {
      setSaveError(getErrorMessages(error).join(" "));
    } finally {
      setSaving(false);
    }
  }

  if (loading && !reviews) return <CardSkeleton />;
  if (errors) {
    return (
      <ErrorState
        title="Could not load reviews"
        messages={errors}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }
  if (!reviews || reviews.length === 0) {
    return (
      <EmptyState
        title="No reviews yet"
        description="Reviews appear here after guests complete a stay."
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {reviews.map((review) => (
          <li key={review._id}>
            <Card>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink">
                    {review.author?.name ?? "Guest"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(review.createdAt)}
                  </p>
                </div>
                <p className="text-sm text-amber-500" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  <span className="text-slate-300">
                    {"★".repeat(5 - review.rating)}
                  </span>
                </p>
                {review.comment && (
                  <p className="text-sm text-slate-600">{review.comment}</p>
                )}

                {editing === review._id ? (
                  <div className="space-y-2">
                    {saveError && <Alert variant="error">{saveError}</Alert>}
                    <Textarea
                      label="Your reply"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={3}
                      maxLength={1000}
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        loading={saving}
                        onClick={() => void saveReply(review._id)}
                      >
                        Save reply
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => setEditing(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {review.reply && (
                      <div className="rounded-lg bg-brand-50 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-ink">Your reply</p>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => startReply(review)}
                          >
                            Edit reply
                          </Button>
                        </div>
                        <p className="text-slate-600">{review.reply}</p>
                      </div>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startReply(review)}
                    >
                      {review.reply ? "Edit reply" : "Reply"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}
