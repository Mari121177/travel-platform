import type { Metadata } from "next";
import { MyPostsClient } from "@/components/blog/MyPostsClient";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "My posts" };

// BLG-03: my posts, drafts included
export default function MyPostsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="My posts" description="Your drafts and published stories." />
      <MyPostsClient />
    </div>
  );
}
