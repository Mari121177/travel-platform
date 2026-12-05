import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostEngagement } from "@/components/blog/PostEngagement";
import { Badge } from "@/components/ui/Badge";
import { Map } from "@/components/ui/icons";
import { assetUrl } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { fetchPost, fetchPublicItinerary, type PublicItinerarySummary } from "@/lib/blog/server";
import { buttonClasses } from "@/lib/ui";
import { formatDate } from "@/lib/utils";

// ISR: no story is built ahead of time, each one is rendered on its first visit
// and then served from the cache for 5 minutes before it is refreshed.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

async function loadPost(id: string) {
  try {
    return await fetchPost(id);
  } catch (error) {
    // Unknown, hidden, draft or malformed ids all look like "not found" to the public
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

async function loadItinerary(id: string): Promise<PublicItinerarySummary | null> {
  try {
    return await fetchPublicItinerary(id);
  } catch {
    return null; // private or removed itineraries are simply not shown
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await loadPost(id).catch(() => null);
  if (!post) return { title: "Story not found" };
  const description = post.body.replace(/\s+/g, " ").trim().slice(0, 160);
  return {
    title: post.title,
    description,
    keywords: post.tags,
    authors: [{ name: post.author.name }],
    openGraph: { title: post.title, description, type: "article" },
  };
}

// BLG-02: a published story. The page is cached and refreshed every 5 minutes (ISR);
// likes and comments are loaded by the Client Component under the story.
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await loadPost(id);
  if (!post) notFound();

  const itinerary = post.itineraryId ? await loadItinerary(post.itineraryId) : null;
  const [cover, ...rest] = post.images;

  return (
    <article className="container-page max-w-3xl py-8 sm:py-10">
      <Link href="/blog" className="text-sm font-semibold text-brand-700 hover:underline">
        ← All stories
      </Link>

      <h1 className="mt-4 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">{post.title}</h1>
      <p className="mt-3 text-sm text-slate-500">
        By{" "}
        <Link href={`/blog/author/${post.author._id}`} className="font-semibold text-slate-800 hover:text-brand-700">
          {post.author.name}
        </Link>
        {" · "}
        {formatDate(post.publishedAt)}
      </p>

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

      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={assetUrl(cover)}
          alt=""
          className="mt-6 max-h-[28rem] w-full rounded-2xl object-cover"
        />
      )}

      <div className="mt-6 whitespace-pre-line break-words text-base leading-relaxed text-slate-800">
        {post.body}
      </div>

      {rest.length > 0 && (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rest.map((url) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={assetUrl(url)} alt="" loading="lazy" className="h-40 w-full rounded-xl object-cover" />
            </li>
          ))}
        </ul>
      )}

      {post.itineraryId && itinerary && (
        <aside className="card-surface mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-brand-50 p-2 text-brand-700">
              <Map className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Attached itinerary</p>
              <p className="font-semibold text-slate-900">{itinerary.title ?? "Travel itinerary"}</p>
              {itinerary.countries && itinerary.countries.length > 0 && (
                <p className="text-sm text-slate-500">{itinerary.countries.join(", ")}</p>
              )}
            </div>
          </div>
          <Link href={`/itineraries/public/${post.itineraryId}`} className={buttonClasses("outline", "md")}>
            View itinerary
          </Link>
        </aside>
      )}

      <PostEngagement
        postId={post._id}
        initialLikeCount={post.likeCount}
        initialCommentCount={post.commentCount}
      />
    </article>
  );
}
