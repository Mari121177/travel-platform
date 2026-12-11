import type { Metadata } from "next";
import Link from "next/link";
import { BlogPager } from "@/components/blog/BlogPager";
import { BlogToolbar } from "@/components/blog/BlogToolbar";
import { PostCard } from "@/components/blog/PostCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { getErrorMessages } from "@/lib/api/errors";
import { POST_TAG_MAX, SEARCH_MAX } from "@/lib/blog/constants";
import { clampPage } from "@/lib/blog/format";
import { fetchPosts } from "@/lib/blog/server";
import { buttonClasses } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Travel stories",
  description: "Read travel stories from the community. Search by keyword or filter by tag.",
};

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

// BLG-02, BLG-08, BLG-09, GEN-05: dynamic server rendering, the URL holds the search, tag and page
export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: Param; tag?: Param; page?: Param }>;
}) {
  const raw = await searchParams;
  const q = first(raw.q)?.trim().slice(0, SEARCH_MAX) || undefined;
  const tag = first(raw.tag)?.trim().toLowerCase().slice(0, POST_TAG_MAX) || undefined;
  const page = clampPage(first(raw.page));

  let data: Awaited<ReturnType<typeof fetchPosts>> | null = null;
  let error: unknown = null;
  try {
    data = await fetchPosts({ page, q, tag });
  } catch (err) {
    error = err;
  }

  const filtered = Boolean(q || tag);

  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <PageHeader
        eyebrow="Stories"
        title="Travel stories"
        description="Real trips, tips and favourite places shared by other travelers."
        actions={<BlogToolbar />}
      />

      <form action="/blog" method="get" role="search" className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <div>
          <label htmlFor="blog-search" className="field-label">
            Search stories
          </label>
          <input
            id="blog-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={SEARCH_MAX}
            placeholder="Title, tag or author"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div>
          <label htmlFor="blog-tag" className="field-label">
            Tag
          </label>
          <input
            id="blog-tag"
            name="tag"
            defaultValue={tag}
            maxLength={POST_TAG_MAX}
            placeholder="e.g. cairo"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div className="flex gap-2">
          <button type="submit" className={buttonClasses("primary", "md")}>
            Search
          </button>
          {filtered && (
            <Link href="/blog" className={buttonClasses("ghost", "md")}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {error || !data ? (
        <ErrorState
          title="We could not load the stories"
          messages={getErrorMessages(error)}
          action={
            <Link href="/blog" className={buttonClasses("primary", "md")}>
              Reload
            </Link>
          }
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          title={filtered ? "No stories match your search" : "No stories yet"}
          description={
            filtered
              ? "Try different words, another tag or clear the filters."
              : "Be the first to share a trip."
          }
          action={
            filtered ? (
              <Link href="/blog" className={buttonClasses("outline", "md")}>
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="text-sm text-slate-500">
            {data.total} {data.total === 1 ? "story" : "stories"}
            {q ? ` for "${q}"` : ""}
            {tag ? ` tagged #${tag}` : ""}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((post) => (
              <PostCard key={post._id} post={post} />
            ))}
          </div>
          <BlogPager
            page={data.page}
            totalPages={data.totalPages}
            basePath="/blog"
            params={{ q, tag }}
          />
        </>
      )}
    </div>
  );
}
