"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { BookOpen, Plus } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/Table";
import { getErrorMessages } from "@/lib/api/errors";
import { deletePost, listMyPosts } from "@/lib/blog/api";
import { revalidateBlogPost } from "@/lib/blog/revalidate";
import { useAuth } from "@/lib/auth/AuthProvider";
import type { MyPostItem, PostStatus } from "@/lib/blog/types";
import { useAsync } from "@/lib/blog/useAsync";
import { buttonClasses } from "@/lib/ui";
import { formatDate } from "@/lib/utils";

const FILTERS: { value: PostStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
];

// BLG-03: my posts, drafts included
export function MyPostsClient() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<PostStatus | "">("");
  const [target, setTarget] = useState<MyPostItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; lines: string[] } | null>(null);
  const posts = useAsync(() => listMyPosts({ page, status }), [page, status]);
  const data = posts.data;

  useEffect(() => {
    if (data && data.items.length === 0 && page > 1) setPage(page - 1);
  }, [data, page]);

  async function confirmDelete() {
    if (!target) return;
    setDeleting(true);
    try {
      await deletePost(target._id);
      await revalidateBlogPost(target._id, user?.id);
      setNotice({ variant: "success", lines: [`"${target.title}" was deleted.`] });
      posts.reload();
    } catch (error) {
      setNotice({ variant: "error", lines: getErrorMessages(error) });
    } finally {
      setDeleting(false);
      setTarget(null);
    }
  }

  return (
    <div className="space-y-5">
      {notice && (
        <Alert variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="Filter posts by status">
          {FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
              className={buttonClasses(status === filter.value ? "primary" : "outline", "sm")}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <Link href="/blog/new" className={buttonClasses("primary", "md")}>
          <Plus className="h-4 w-4" />
          Write a story
        </Link>
      </div>

      <Card>
        {posts.loading && !data ? (
          <div className="space-y-3 p-6" aria-busy="true">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : !data ? (
          <div className="p-6">
            <ErrorState title="We could not load your posts" messages={getErrorMessages(posts.error)} onRetry={posts.reload} />
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title={status ? `No ${status === "draft" ? "drafts" : "published stories"}` : "You have not written anything yet"}
              description="Share a trip, a tip or a favourite place with other travelers."
              action={
                <Link href="/blog/new" className={buttonClasses("primary", "md")}>
                  Write a story
                </Link>
              }
            />
          </div>
        ) : (
          <div className={posts.loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <Table>
              <THead>
                <Tr>
                  <Th>Title</Th>
                  <Th>Status</Th>
                  <Th>Likes</Th>
                  <Th>Comments</Th>
                  <Th>Created</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </Tr>
              </THead>
              <TBody>
                {data.items.map((post) => (
                  <Tr key={post._id}>
                    <Td className="max-w-xs font-semibold text-slate-900">
                      <span className="line-clamp-2">{post.title}</span>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={post.status === "published" ? "success" : "neutral"}>
                          {post.status === "published" ? "Published" : "Draft"}
                        </Badge>
                        {post.isHidden && <Badge variant="warning">Hidden by moderators</Badge>}
                      </div>
                    </Td>
                    <Td>{post.likeCount}</Td>
                    <Td>{post.commentCount}</Td>
                    <Td>{formatDate(post.createdAt)}</Td>
                    <Td>
                      <div className="flex flex-wrap justify-end gap-2">
                        {post.status === "published" && !post.isHidden && (
                          <Link href={`/blog/${post._id}`} className={buttonClasses("outline", "sm")}>
                            View
                          </Link>
                        )}
                        <Link href={`/blog/${post._id}/edit`} className={buttonClasses("ghost", "sm")}>
                          Edit
                        </Link>
                        <button type="button" onClick={() => setTarget(post)} className={buttonClasses("danger", "sm")}>
                          Delete
                        </button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
            <div className="border-t border-slate-100 p-4">
              <Pagination page={data.page} totalPages={Math.max(1, data.totalPages)} onPageChange={setPage} disabled={posts.loading} />
            </div>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        onConfirm={() => void confirmDelete()}
        loading={deleting}
        title="Delete this story?"
        description="The story, its comments, likes and images are deleted for good. This cannot be undone."
        confirmLabel="Delete story"
      />
    </div>
  );
}
