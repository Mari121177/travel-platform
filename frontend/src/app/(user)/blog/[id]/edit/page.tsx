import type { Metadata } from "next";
import { PostEditor } from "@/components/blog/PostEditor";

export const metadata: Metadata = { title: "Edit story" };

// BLG-04, BLG-08, BLG-10, BLG-13: edit one of my stories
export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostEditor postId={id} />;
}
