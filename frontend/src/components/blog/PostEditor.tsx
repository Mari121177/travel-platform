"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, getErrorMessages } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/AuthProvider";
import { addPostImage, createPost, getPost, listMyItineraries, updatePost } from "@/lib/blog/api";
import { POST_BODY_MAX, POST_TITLE_MAX } from "@/lib/blog/constants";
import { addTag } from "@/lib/blog/format";
import type { PostDetail, PostInput, PostStatus } from "@/lib/blog/types";
import { useAsync } from "@/lib/blog/useAsync";
import { revalidateBlogPost } from "@/lib/blog/revalidate";
import { buttonClasses } from "@/lib/ui";
import { ImageManager, type StagedImage } from "./ImageManager";
import { TagInput } from "./TagInput";

// BLG-01, BLG-04, BLG-08, BLG-10, BLG-13: write or edit a story.
// Without a postId it creates a new post, with a postId it edits that post.
export function PostEditor({ postId }: { postId?: string }) {
  if (!postId) return <PostForm />;
  return <EditLoader postId={postId} />;
}

function EditLoader({ postId }: { postId: string }) {
  const { user } = useAuth();
  const query = useAsync(() => getPost(postId), [postId]);

  if (query.loading && !query.data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!query.data) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <EmptyState
          title="Story not found"
          description="This story does not exist or is not yours."
          action={
            <Link href="/blog/mine" className={buttonClasses("primary", "md")}>
              My posts
            </Link>
          }
        />
      );
    }
    return <ErrorState messages={getErrorMessages(query.error)} onRetry={query.reload} />;
  }
  if (user && query.data.author._id !== user.id) {
    return (
      <EmptyState
        title="You can only edit your own stories"
        action={
          <Link href="/blog/mine" className={buttonClasses("primary", "md")}>
            My posts
          </Link>
        }
      />
    );
  }
  return <PostForm postId={postId} initial={query.data} />;
}

function PostForm({ postId, initial }: { postId?: string; initial?: PostDetail }) {
  const router = useRouter();
  const { user } = useAuth();
  const authorId = initial?.author?._id ?? user?.id;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagText, setTagText] = useState("");
  const [existingImages, setExistingImages] = useState<string[]>(initial?.images ?? []);
  const [staged, setStaged] = useState<StagedImage[]>([]);
  const [itineraryId, setItineraryId] = useState(initial?.itineraryId ?? "");
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saving, setSaving] = useState<PostStatus | null>(null);
  const [partial, setPartial] = useState<{ id: string; failures: string[] } | null>(null);

  const itineraries = useAsync(() => listMyItineraries(), []);
  const wasPublished = initial?.status === "published";
  // The backend can switch an attached itinerary but not detach it
  const hadItinerary = Boolean(initial?.itineraryId);

  async function submit(status: PostStatus) {
    setMessages([]);
    const found: { title?: string; body?: string } = {};
    if (!title.trim()) found.title = "Give your story a title";
    else if (title.trim().length > POST_TITLE_MAX) found.title = `The title can have at most ${POST_TITLE_MAX} characters`;
    if (!body.trim()) found.body = "Write something before you save";
    else if (body.trim().length > POST_BODY_MAX) found.body = `The story can have at most ${POST_BODY_MAX} characters`;
    setErrors(found);

    // A tag that is typed but not confirmed yet counts too
    let finalTags = tags;
    if (tagText.trim()) {
      const result = addTag(tags, tagText);
      if (result.error) {
        setMessages([result.error]);
        return;
      }
      finalTags = result.tags;
      setTags(result.tags);
      setTagText("");
    }
    if (Object.keys(found).length > 0) return;

    const input: PostInput = {
      title: title.trim(),
      body: body.trim(),
      tags: finalTags,
      status,
      ...(itineraryId ? { itineraryId } : {}),
    };

    setSaving(status);
    try {
      let id = postId;
      if (postId) {
        await updatePost(postId, input);
        await revalidateBlogPost(postId, authorId);
      } else {
        const created = await createPost(input);
        id = created._id;
        // New post: upload the chosen images now that the post exists
        const failures: string[] = [];
        for (const item of staged) {
          try {
            await addPostImage(created._id, item.file);
          } catch (error) {
            failures.push(`${item.file.name}: ${getErrorMessages(error).join(" ")}`);
          }
        }
        if (failures.length > 0) {
          setPartial({ id: created._id, failures });
          setSaving(null);
          return;
        }
        await revalidateBlogPost(created._id, authorId);
      }
      router.push(status === "published" ? `/blog/${id}` : "/blog/mine");
    } catch (error) {
      setMessages(getErrorMessages(error));
      setSaving(null);
    }
  }

  if (partial) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert variant="warning" title="Your story was saved, but some images could not be uploaded">
          <ul className="list-disc pl-4">
            {partial.failures.map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        </Alert>
        <Link href={`/blog/${partial.id}/edit`} className={buttonClasses("primary", "md")}>
          Continue editing
        </Link>
      </div>
    );
  }

  const busy = saving !== null;
  const itineraryList = itineraries.data ?? [];
  const attachedMissing = itineraryId && !itineraryList.some((item) => item._id === itineraryId);

  return (
    <form onSubmit={(event) => event.preventDefault()} noValidate className="mx-auto max-w-3xl space-y-6">
      {messages.length > 0 && (
        <Alert variant="error" title="Your story could not be saved">
          <ul className="list-disc pl-4">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{postId ? "Edit your story" : "Write a story"}</CardTitle>
          <CardDescription>
            {wasPublished
              ? "This story is published. Moving it to drafts hides it from everyone else."
              : "Save a draft that only you can see, or publish it for everyone."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Input
            id="post-title"
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={POST_TITLE_MAX}
            hint={`${title.length}/${POST_TITLE_MAX}`}
            error={errors.title}
          />
          <Textarea
            id="post-body"
            label="Story"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={14}
            maxLength={POST_BODY_MAX}
            hint={`${body.length}/${POST_BODY_MAX}`}
            error={errors.body}
          />
          <TagInput id="post-tags" tags={tags} onChange={setTags} text={tagText} onTextChange={setTagText} />
          <ImageManager
            postId={postId}
            existing={existingImages}
            onExistingChange={setExistingImages}
            staged={staged}
            onStagedChange={setStaged}
          />
          <Select
            id="post-itinerary"
            label="Attach an itinerary (optional)"
            value={itineraryId}
            onChange={(event) => setItineraryId(event.target.value)}
            disabled={itineraries.loading && !itineraries.data}
            hint={
              itineraries.error
                ? "Your itineraries could not be loaded."
                : hadItinerary
                  ? "You can switch to another itinerary."
                  : "Readers see a link to a public itinerary."
            }
          >
            {!hadItinerary && <option value="">No itinerary</option>}
            {attachedMissing && <option value={itineraryId}>Currently attached itinerary</option>}
            {itineraryList.map((item) => (
              <option key={item._id} value={item._id}>
                {item.title}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-end gap-3">
        <Link href="/blog/mine" className={buttonClasses("ghost", "md")}>
          Cancel
        </Link>
        {wasPublished ? (
          <>
            <Button variant="outline" onClick={() => void submit("draft")} loading={saving === "draft"} disabled={busy}>
              Move to drafts
            </Button>
            <Button onClick={() => void submit("published")} loading={saving === "published"} disabled={busy}>
              Save changes
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => void submit("draft")} loading={saving === "draft"} disabled={busy}>
              Save draft
            </Button>
            <Button onClick={() => void submit("published")} loading={saving === "published"} disabled={busy}>
              Publish
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
