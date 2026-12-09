export type PostStatus = "draft" | "published";

export interface Paged<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PostAuthor {
  _id: string;
  name: string;
}

// One card in a list of published posts (BLG-02, BLG-08, BLG-09, BLG-12)
export interface PostListItem {
  _id: string;
  title: string;
  excerpt: string;
  tags: string[];
  publishedAt: string | null;
  likeCount: number;
  commentCount: number;
  coverImage?: string | null;
  author?: PostAuthor | null; // not included on the author page
}

export interface PostComment {
  _id: string;
  text: string;
  isHidden: boolean;
  createdAt: string;
  author: { _id: string | null; name: string };
}

export interface PostDetail {
  _id: string;
  title: string;
  body: string;
  tags: string[];
  images: string[];
  status: PostStatus;
  publishedAt: string | null;
  itineraryId: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  author: PostAuthor;
  comments: Paged<PostComment>;
}

// One row of "my posts" (BLG-03)
export interface MyPostItem {
  _id: string;
  title: string;
  status: PostStatus;
  isHidden?: boolean;
  createdAt: string;
  publishedAt: string | null;
  likeCount: number;
  commentCount: number;
  itineraryId?: string | null;
}

export interface AuthorItinerary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string | null;
  dayCount: number;
  updatedAt: string;
}

export interface AuthorPage {
  author: { _id: string; name: string; joinedAt: string };
  posts: Paged<PostListItem>;
  itineraries: Paged<AuthorItinerary>;
}

export interface PostInput {
  title: string;
  body: string;
  tags: string[];
  status: PostStatus;
  itineraryId?: string;
}

export interface ItineraryOption {
  _id: string;
  title: string;
}
