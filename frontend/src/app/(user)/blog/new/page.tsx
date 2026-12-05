import type { Metadata } from "next";
import { PostEditor } from "@/components/blog/PostEditor";

export const metadata: Metadata = { title: "Write a story" };

// BLG-01: create a story as a draft or published (Dynamic SSR shell + Client Component)
export default function NewPostPage() {
  return <PostEditor />;
}
