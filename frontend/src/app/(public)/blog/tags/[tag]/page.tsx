import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogPager } from "@/components/blog/BlogPager";
import { PostCard } from "@/components/blog/PostCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { clampPage } from "@/lib/blog/format";
import { fetchTagPosts } from "@/lib/blog/server";
import { buttonClasses } from "@/lib/ui";

function decodeTag(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const tag = decodeTag((await params).tag);
  return {
    title: `#${tag} stories`,
    description: `Travel stories tagged ${tag}.`,
  };
}

// BLG-08: stories with one tag, dynamic server rendering
export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const tag = decodeTag((await params).tag);
  const rawPage = (await searchParams).page;
  const page = clampPage(Array.isArray(rawPage) ? rawPage[0] : rawPage);

  let data: Awaited<ReturnType<typeof fetchTagPosts>> | null = null;
  let error: unknown = null;
  try {
    data = await fetchTagPosts(tag, page);
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) notFound();
    error = err;
  }

  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <PageHeader
        eyebrow="Tag"
        title={`#${tag}`}
        description="Stories with this tag."
        actions={
          <Link href="/blog" className={buttonClasses("outline", "md")}>
            All stories
          </Link>
        }
      />

      {error || !data ? (
        <ErrorState
          title="We could not load the stories"
          messages={getErrorMessages(error)}
          action={
            <Link href={`/blog/tags/${encodeURIComponent(tag)}`} className={buttonClasses("primary", "md")}>
              Reload
            </Link>
          }
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No stories with this tag"
          description="Try another tag or browse all stories."
          action={
            <Link href="/blog" className={buttonClasses("primary", "md")}>
              Browse all stories
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((post) => (
              <PostCard key={post._id} post={post} />
            ))}
          </div>
          <BlogPager
            page={data.page}
            totalPages={data.totalPages}
            basePath={`/blog/tags/${encodeURIComponent(tag)}`}
          />
        </>
      )}
    </div>
  );
}
