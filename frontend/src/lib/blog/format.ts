import { POST_MAX_TAGS, POST_TAG_MAX } from "./constants";

// Tags are saved in lower case, trimmed, once each (BLG-08)
export function normalizeTag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface TagCheck {
  tags: string[];
  error: string | null;
}

export function addTag(current: string[], raw: string): TagCheck {
  const tag = normalizeTag(raw.replace(/^#/, ""));
  if (!tag) return { tags: current, error: null };
  if (current.includes(tag)) return { tags: current, error: `"${tag}" is already added` };
  if (tag.length > POST_TAG_MAX) {
    return { tags: current, error: `A tag can have at most ${POST_TAG_MAX} characters` };
  }
  if (current.length >= POST_MAX_TAGS) {
    return { tags: current, error: `A post can have at most ${POST_MAX_TAGS} tags` };
  }
  return { tags: [...current, tag], error: null };
}

// "/uploads/<uuid>.jpg" -> "<uuid>" (the image id used by DELETE /posts/:id/images/:imageId)
export function imageIdFromUrl(url: string): string {
  const name = url.split("/").pop() ?? url;
  return name.replace(/\.(jpg|png)$/i, "");
}

export function clampPage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 100000 ? page : 1;
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
