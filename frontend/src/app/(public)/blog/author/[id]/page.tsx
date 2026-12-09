import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogPager } from "@/components/blog/BlogPager";
import { PostCard } from "@/components/blog/PostCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { clampPage } from "@/lib/blog/format";
import { fetchAuthorPage } from "@/lib/blog/server";
import { buttonClasses } from "@/lib/ui";
import { formatDate, initials } from "@/lib/utils";

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

async function load(id: string, postsPage: number, itinerariesPage: number) {
  try {
    return { data: await fetchAuthorPage(id, postsPage, itinerariesPage), error: null };
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    return { data: null, error };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const data = await fetchAuthorPage(id, 1, 1);
    return {
      title: `${data.author.name} - travel stories`,
      description: `Stories and public itineraries by ${data.author.name}.`,
    };
  } catch {
    return { title: "Author" };
  }
}

// BLG-12: an author's stories and public itineraries.
// The data is cached for 5 minutes, the page numbers come from the URL.
export default async function AuthorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ postsPage?: Param; itinerariesPage?: Param }>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const postsPage = clampPage(first(raw.postsPage));
  const itinerariesPage = clampPage(first(raw.itinerariesPage));
  const { data, error } = await load(id, postsPage, itinerariesPage);

  if (!data) {
    return (
      <div className="container-page py-10">
        <ErrorState
          title="We could not load this author"
          messages={getErrorMessages(error)}
          action={
            <Link href={`/blog/author/${id}`} className={buttonClasses("primary", "md")}>
              Reload
            </Link>
          }
        />
      </div>
    );
  }

  const basePath = `/blog/author/${id}`;

  return (
    <div className="container-page space-y-10 py-8 sm:py-10">
      <header className="flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-xl font-bold text-brand-700">
          {initials(data.author.name)}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{data.author.name}</h1>
          <p className="text-sm text-slate-500">Member since {formatDate(data.author.joinedAt)}</p>
        </div>
      </header>

      <section aria-labelledby="author-posts">
        <h2 id="author-posts" className="text-xl font-semibold text-slate-900">
          Stories ({data.posts.total})
        </h2>
        {data.posts.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No published stories yet" description="This author has not published anything." />
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.posts.items.map((post) => (
                <PostCard key={post._id} post={post} showAuthor={false} />
              ))}
            </div>
            <BlogPager
              page={data.posts.page}
              totalPages={data.posts.totalPages}
              basePath={basePath}
              pageParam="postsPage"
              params={{ itinerariesPage: itinerariesPage > 1 ? itinerariesPage : undefined }}
            />
          </>
        )}
      </section>

      <section aria-labelledby="author-itineraries">
        <h2 id="author-itineraries" className="text-xl font-semibold text-slate-900">
          Public itineraries ({data.itineraries.total})
        </h2>
        {data.itineraries.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No public itineraries" description="This author has not shared an itinerary." />
          </div>
        ) : (
          <>
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.itineraries.items.map((itinerary) => (
                <li key={itinerary._id} className="card-surface p-5">
                  <h3 className="font-semibold text-slate-900">
                    <Link href={`/itineraries/public/${itinerary._id}`} className="hover:text-brand-700">
                      {itinerary.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {itinerary.countries.join(", ") || "No country yet"}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    {itinerary.dayCount} {itinerary.dayCount === 1 ? "day" : "days"}
                    {itinerary.startDate ? ` · starts ${formatDate(itinerary.startDate)}` : ""}
                  </p>
                </li>
              ))}
            </ul>
            <BlogPager
              page={data.itineraries.page}
              totalPages={data.itineraries.totalPages}
              basePath={basePath}
              pageParam="itinerariesPage"
              params={{ postsPage: postsPage > 1 ? postsPage : undefined }}
            />
          </>
        )}
      </section>
    </div>
  );
}
