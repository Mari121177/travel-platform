import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Heart } from "@/components/ui/icons";
import { assetUrl } from "@/lib/api/client";
import type { PostListItem } from "@/lib/blog/types";
import { formatDate } from "@/lib/utils";

// One story in a list (BLG-02). Works in Server and Client Components.
export function PostCard({
  post,
  showAuthor = true,
}: {
  post: PostListItem;
  showAuthor?: boolean;
}) {
  return (
    <article className="group card-surface flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop">
      {post.coverImage && (
        <Link href={`/blog/${post._id}`} tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={assetUrl(post.coverImage)}
            alt=""
            loading="lazy"
            className="h-44 w-full object-cover"
          />
        </Link>
      )}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold leading-snug text-slate-900">
          <Link href={`/blog/${post._id}`} className="hover:text-brand-700">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">{post.excerpt}</p>

        {post.tags.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
            {post.tags.map((tag) => (
              <li key={tag}>
                <Link href={`/blog/tags/${encodeURIComponent(tag)}`}>
                  <Badge variant="brand">#{tag}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {showAuthor && post.author && (
              <>
                <Link href={`/blog/author/${post.author._id}`} className="font-medium text-slate-700 hover:text-brand-700">
                  {post.author.name}
                </Link>
                {" · "}
              </>
            )}
            {formatDate(post.publishedAt)}
          </span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" />
              {post.likeCount}
            </span>
            <span>
              {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}
            </span>
          </span>
        </div>
      </div>
    </article>
  );
}
