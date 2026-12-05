"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Heart } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { getErrorMessages } from "@/lib/api/errors";
import {
  createComment,
  deleteComment,
  getPost,
  likePost,
  unlikePost,
  updateComment,
} from "@/lib/blog/api";
import { COMMENT_MAX } from "@/lib/blog/constants";
import type { PostComment } from "@/lib/blog/types";
import { useAsync } from "@/lib/blog/useAsync";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatDateTime } from "@/lib/utils";
import { ReportDialog } from "./ReportDialog";

// Likes (BLG-06), comments (BLG-05, BLG-07) and reports (GEN-09) of one published post.
// This part is interactive, so it is a Client Component next to the cached post page.
export function PostEngagement({
  postId,
  initialLikeCount,
  initialCommentCount,
}: {
  postId: string;
  initialLikeCount: number;
  initialCommentCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const canInteract = user?.role === "user";
  const isGuest = !user;

  const [page, setPage] = useState(1);
  const query = useAsync(() => getPost(postId, page), [postId, page]);
  const post = query.data;

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [likeBusy, setLikeBusy] = useState(false);
  const [notice, setNotice] = useState<string[]>([]);
  const [reportTarget, setReportTarget] = useState<{ target: "post" | "comment"; id: string } | null>(null);

  useEffect(() => {
    if (post) {
      setLiked(post.likedByMe);
      setLikeCount(post.likeCount);
    }
  }, [post]);

  function goToLogin() {
    router.push(`/login?next=${encodeURIComponent(pathname)}`);
  }

  async function toggleLike() {
    if (isGuest) return goToLogin();
    if (!canInteract) return;
    setLikeBusy(true);
    setNotice([]);
    try {
      const result = liked ? await unlikePost(postId) : await likePost(postId);
      setLiked(result.liked);
      setLikeCount(result.likeCount);
    } catch (error) {
      setNotice(getErrorMessages(error));
      query.reload();
    } finally {
      setLikeBusy(false);
    }
  }

  const comments = post?.comments;
  const commentCount = post?.commentCount ?? initialCommentCount;

  return (
    <section aria-labelledby="engagement-heading" className="mt-10 border-t border-slate-200 pt-8">
      <h2 id="engagement-heading" className="sr-only">
        Likes and comments
      </h2>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={liked ? "primary" : "outline"}
          onClick={() => void toggleLike()}
          loading={likeBusy}
          disabled={!isGuest && !canInteract}
          aria-pressed={liked}
        >
          <Heart className="h-4 w-4" />
          {liked ? "Liked" : "Like"} · {likeCount}
        </Button>
        {canInteract && (
          <Button variant="ghost" onClick={() => setReportTarget({ target: "post", id: postId })}>
            Report this post
          </Button>
        )}
      </div>

      {notice.length > 0 && (
        <Alert variant="error" className="mt-4" onDismiss={() => setNotice([])}>
          {notice.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Alert>
      )}

      <h3 className="mt-8 text-xl font-semibold text-slate-900">
        Comments ({commentCount})
      </h3>

      {isGuest ? (
        <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>{" "}
          to like, comment or report.
        </p>
      ) : canInteract ? (
        <CommentForm
          postId={postId}
          onPosted={() => {
            const lastPage = Math.max(1, Math.ceil(((comments?.total ?? 0) + 1) / (comments?.limit ?? 10)));
            if (lastPage === page) query.reload();
            else setPage(lastPage);
          }}
        />
      ) : (
        <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          Only travelers can like, comment or report stories.
        </p>
      )}

      <div className="mt-6">
        {query.loading && !comments ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !comments ? (
          <Alert variant="error" title="Comments could not be loaded">
            <Button variant="outline" size="sm" onClick={query.reload} className="mt-2">
              Try again
            </Button>
          </Alert>
        ) : comments.items.length === 0 ? (
          <p className="text-sm text-slate-500">No comments yet. Be the first to share your thoughts.</p>
        ) : (
          <ul className={`space-y-4 ${query.loading ? "opacity-60" : ""}`}>
            {comments.items.map((comment) => (
              <CommentItem
                key={comment._id}
                comment={comment}
                isOwn={Boolean(user) && comment.author._id === user?.id}
                canReport={canInteract}
                onChanged={query.reload}
                onReport={() => setReportTarget({ target: "comment", id: comment._id })}
              />
            ))}
          </ul>
        )}
        {comments && (
          <Pagination
            className="mt-6"
            page={comments.page}
            totalPages={Math.max(1, comments.totalPages)}
            onPageChange={setPage}
            disabled={query.loading}
          />
        )}
      </div>

      {reportTarget && (
        <ReportDialog
          open
          onClose={() => setReportTarget(null)}
          target={reportTarget.target}
          targetId={reportTarget.id}
        />
      )}
    </section>
  );
}

function CommentForm({ postId, onPosted }: { postId: string; onPosted: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessages([]);
    if (!text.trim()) {
      setError("Write a comment first");
      return;
    }
    setError(null);
    setSending(true);
    try {
      await createComment(postId, text.trim());
      setText("");
      onPosted();
    } catch (err) {
      setMessages(getErrorMessages(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-3 space-y-3">
      {messages.length > 0 && (
        <Alert variant="error">
          {messages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </Alert>
      )}
      <Textarea
        id="new-comment"
        label="Add a comment"
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={COMMENT_MAX}
        rows={3}
        hint={`${text.length}/${COMMENT_MAX}`}
        error={error}
      />
      <div className="flex justify-end">
        <Button type="submit" loading={sending}>
          Post comment
        </Button>
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  isOwn,
  canReport,
  onChanged,
  onReport,
}: {
  comment: PostComment;
  isOwn: boolean;
  canReport: boolean;
  onChanged: () => void;
  onReport: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(comment.text);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function save() {
    setMessages([]);
    if (!text.trim()) {
      setError("A comment cannot be empty");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateComment(comment._id, text.trim());
      setEditing(false);
      onChanged();
    } catch (err) {
      setMessages(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await deleteComment(comment._id);
      onChanged();
    } catch (err) {
      setMessages(getErrorMessages(err));
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <li className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          {comment.author._id ? (
            <Link href={`/blog/author/${comment.author._id}`} className="font-semibold text-slate-900 hover:text-brand-700">
              {comment.author.name}
            </Link>
          ) : (
            <span className="font-semibold text-slate-500">{comment.author.name}</span>
          )}
          <span className="ml-2 text-xs text-slate-500">{formatDateTime(comment.createdAt)}</span>
        </p>
        {comment.isHidden && <Badge variant="warning">Hidden by moderators</Badge>}
      </div>

      {messages.length > 0 && (
        <Alert variant="error" className="mt-2">
          {messages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </Alert>
      )}

      {editing ? (
        <div className="mt-3 space-y-3">
          <Textarea
            id={`edit-comment-${comment._id}`}
            label="Edit your comment"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={COMMENT_MAX}
            rows={3}
            hint={`${text.length}/${COMMENT_MAX}`}
            error={error}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditing(false);
                setText(comment.text);
                setError(null);
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={() => void save()} loading={saving}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-700">{comment.text}</p>
      )}

      {!editing && (isOwn || canReport) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {isOwn ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" onClick={onReport}>
              Report
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        loading={deleting}
        title="Delete this comment?"
        description="This cannot be undone."
        confirmLabel="Delete comment"
      />
    </li>
  );
}
