// Browser-side blog API calls (BLG-01 to BLG-13, GEN-09)
import { api } from "@/lib/api/client";
import type {
  ItineraryOption,
  MyPostItem,
  Paged,
  PostDetail,
  PostInput,
  PostStatus,
} from "./types";

export function getPost(postId: string, commentsPage = 1) {
  return api.get<PostDetail>(`/posts/${postId}`, { query: { commentsPage } });
}

export function listMyPosts(query: { page: number; status?: PostStatus | "" }) {
  return api.get<Paged<MyPostItem>>("/posts/mine", {
    query: { page: query.page, status: query.status },
  });
}

export function createPost(input: PostInput) {
  return api.post<{ _id: string }>("/posts", input);
}

export function updatePost(postId: string, input: PostInput) {
  return api.patch<{ _id: string }>(`/posts/${postId}`, input);
}

export function deletePost(postId: string) {
  return api.delete<{ deleted: boolean }>(`/posts/${postId}`);
}

export function addPostImage(postId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return api.upload<{ imageId: string; url: string }>(`/posts/${postId}/images`, form);
}

export function removePostImage(postId: string, imageId: string) {
  return api.delete<unknown>(`/posts/${postId}/images/${imageId}`);
}

export function likePost(postId: string) {
  return api.post<{ liked: boolean; likeCount: number }>(`/posts/${postId}/like`);
}

export function unlikePost(postId: string) {
  return api.delete<{ liked: boolean; likeCount: number }>(`/posts/${postId}/like`);
}

export function createComment(postId: string, text: string) {
  return api.post<{ _id: string }>(`/posts/${postId}/comments`, { text });
}

export function updateComment(commentId: string, text: string) {
  return api.patch<{ _id: string }>(`/comments/${commentId}`, { text });
}

export function deleteComment(commentId: string) {
  return api.delete<{ deleted: boolean }>(`/comments/${commentId}`);
}

// ---------- GEN-09: report a post or a comment ----------
// If POST /api/reports in Swagger uses other field names, change them here only.
export type ReportTarget = "post" | "comment";

export function createReport(input: { target: ReportTarget; targetId: string; reason: string }) {
  return api.post<unknown>("/reports", {
    type: input.target,
    targetId: input.targetId,
    reason: input.reason,
  });
}

// ---------- BLG-13: the author's itineraries for the dropdown ----------
// The list is paged (10 per page), so every page is read.
export async function listMyItineraries(): Promise<ItineraryOption[]> {
  const options: ItineraryOption[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = await api.get<{ items?: ItineraryOption[]; totalPages?: number }>(
      "/itineraries",
      { query: { page } },
    );
    for (const item of result.items ?? []) {
      options.push({ _id: item._id, title: item.title });
    }
    totalPages = result.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages && page <= 10);
  return options;
}
