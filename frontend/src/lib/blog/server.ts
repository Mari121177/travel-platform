// Server-side blog fetches. Import this only from Server Components.
import { serverApiFetch, serverApiPublic } from "@/lib/api/server";
import { buildQuery } from "./format";
import type { AuthorPage, Paged, PostDetail, PostListItem } from "./types";

// Lists change often and depend on the URL: always fresh (dynamic SSR)
export function fetchPosts(query: { page: number; q?: string; tag?: string }) {
  return serverApiFetch<Paged<PostListItem>>(
    `/posts${buildQuery({ page: query.page, q: query.q, tag: query.tag })}`,
  );
}

export function fetchTagPosts(tag: string, page: number) {
  return serverApiFetch<Paged<PostListItem> & { tag?: string }>(
    `/tags/${encodeURIComponent(tag)}/posts${buildQuery({ page })}`,
  );
}

// A published post is cached and refreshed every 5 minutes (ISR)
export function fetchPost(postId: string) {
  return serverApiPublic<PostDetail>(`/posts/${encodeURIComponent(postId)}`, 300);
}

// The author page is cached too, the page numbers come from the URL
export function fetchAuthorPage(authorId: string, postsPage: number, itinerariesPage: number) {
  return serverApiPublic<AuthorPage>(
    `/authors/${encodeURIComponent(authorId)}${buildQuery({ postsPage, itinerariesPage })}`,
    300,
  );
}

export interface PublicItinerarySummary {
  title?: string;
  countries?: string[];
  startDate?: string | null;
  days?: unknown[];
}

export function fetchPublicItinerary(itineraryId: string) {
  return serverApiPublic<PublicItinerarySummary>(
    `/itineraries/public/${encodeURIComponent(itineraryId)}`,
    300,
  );
}
