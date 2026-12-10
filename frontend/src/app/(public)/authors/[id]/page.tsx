import { redirect } from "next/navigation";

// BLG-12: the real public author page lives at /blog/author/[id]. Keep this
// legacy path working by redirecting to it.
export default async function AuthorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/blog/author/${id}`);
}
