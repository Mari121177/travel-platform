"use server";

import { revalidatePath } from "next/cache";

/**
 * BLG-04/BLG-10: the public story page is ISR-cached. After an author edits or
 * deletes a story (or its images), clear the cached page so the change shows
 * immediately instead of waiting for the 5-minute refresh.
 */
export async function revalidateBlogPost(postId: string, authorId?: string) {
  revalidatePath(`/blog/${postId}`);
  revalidatePath("/blog");
  revalidatePath("/blog/mine");
  if (authorId) revalidatePath(`/blog/author/${authorId}`);
}
