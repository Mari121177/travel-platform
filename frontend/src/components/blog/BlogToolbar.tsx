"use client";

import Link from "next/link";
import { Pencil, Plus } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth/AuthProvider";
import { buttonClasses } from "@/lib/ui";

// "Write a story" and "My posts". Only travelers write; guests are asked to log in first.
export function BlogToolbar() {
  const { user, status } = useAuth();
  if (status === "loading") return null;
  if (user && user.role !== "user") return null;
  return (
    <div className="flex flex-wrap gap-2">
      {user && (
        <Link href="/blog/mine" className={buttonClasses("outline", "md")}>
          <Pencil className="h-4 w-4" />
          My posts
        </Link>
      )}
      <Link
        href={user ? "/blog/new" : "/login?next=/blog/new"}
        className={buttonClasses("primary", "md")}
      >
        <Plus className="h-4 w-4" />
        Write a story
      </Link>
    </div>
  );
}
