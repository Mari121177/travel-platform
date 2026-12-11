"use client";

import { useRouter } from "next/navigation";
import { Pagination } from "@/components/ui/Pagination";
import { buildQuery } from "@/lib/blog/format";

// Page buttons for pages that keep their state in the URL (server-rendered lists).
// "params" are the other query values to keep, "pageParam" is the name of the page value.
export function BlogPager({
  page,
  totalPages,
  basePath,
  params = {},
  pageParam = "page",
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params?: Record<string, string | number | undefined>;
  pageParam?: string;
}) {
  const router = useRouter();
  if (totalPages <= 1) return null;

  function goTo(next: number) {
    router.push(
      `${basePath}${buildQuery({ ...params, [pageParam]: next > 1 ? next : undefined })}`,
    );
  }

  return (
    <div className="mt-8">
      <Pagination page={page} totalPages={totalPages} onPageChange={goTo} />
    </div>
  );
}
