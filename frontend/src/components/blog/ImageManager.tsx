"use client";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Plus, Trash } from "@/components/ui/icons";
import { assetUrl } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { addPostImage, removePostImage } from "@/lib/blog/api";
import { revalidateBlogPost } from "@/lib/blog/revalidate";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, POST_MAX_IMAGES } from "@/lib/blog/constants";
import { imageIdFromUrl } from "@/lib/blog/format";

export interface StagedImage {
  key: string;
  file: File;
  preview: string;
}

// BLG-10 and GEN-08: up to 5 images per post, JPG or PNG, 5 MB each.
// New post: the files wait here and are uploaded after the post is created.
// Existing post: files upload right away and removing one deletes it right away.
export function ImageManager({
  postId,
  existing,
  onExistingChange,
  staged,
  onStagedChange,
}: {
  postId?: string;
  existing: string[];
  onExistingChange: (urls: string[]) => void;
  staged: StagedImage[];
  onStagedChange: (items: StagedImage[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [removeUrl, setRemoveUrl] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  // Free the preview memory when the form closes
  const stagedRef = useRef(staged);
  stagedRef.current = staged;
  useEffect(
    () => () => {
      stagedRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    [],
  );

  const total = existing.length + staged.length;
  const room = POST_MAX_IMAGES - total;

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const problems: string[] = [];
    const accepted: File[] = [];
    for (const file of Array.from(files)) {
      if (!IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name}: only JPG and PNG images are allowed.`);
      } else if (file.size > MAX_IMAGE_BYTES) {
        problems.push(`${file.name}: the image is larger than 5 MB.`);
      } else if (accepted.length >= room) {
        problems.push(`${file.name}: a post can have at most ${POST_MAX_IMAGES} images.`);
      } else {
        accepted.push(file);
      }
    }
    setMessages(problems);
    if (input.current) input.current.value = "";
    if (accepted.length === 0) return;

    if (!postId) {
      onStagedChange([
        ...staged,
        ...accepted.map((file) => ({
          key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
          file,
          preview: URL.createObjectURL(file),
        })),
      ]);
      return;
    }

    setUploading(true);
    let current = existing;
    const failures: string[] = [];
    for (const file of accepted) {
      try {
        const uploaded = await addPostImage(postId, file);
        current = [...current, uploaded.url];
        onExistingChange(current);
      } catch (error) {
        failures.push(`${file.name}: ${getErrorMessages(error).join(" ")}`);
      }
    }
    setMessages([...problems, ...failures]);
    setUploading(false);
    if (postId && current.length !== existing.length) {
      await revalidateBlogPost(postId);
    }
  }

  async function confirmRemove() {
    if (!postId || !removeUrl) return;
    setRemoving(true);
    try {
      await removePostImage(postId, imageIdFromUrl(removeUrl));
      onExistingChange(existing.filter((url) => url !== removeUrl));
      await revalidateBlogPost(postId);
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setRemoving(false);
      setRemoveUrl(null);
    }
  }

  return (
    <div>
      <p className="field-label">Images</p>
      {messages.length > 0 && (
        <Alert variant="error" className="mt-2" onDismiss={() => setMessages([])}>
          {messages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </Alert>
      )}

      {total > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {existing.map((url) => (
            <li key={url} className="relative overflow-hidden rounded-xl border border-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={assetUrl(url)} alt="Post image" className="h-28 w-full object-cover" />
              <button
                type="button"
                aria-label="Remove this image"
                onClick={() => setRemoveUrl(url)}
                className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"
              >
                <Trash className="h-4 w-4" />
              </button>
            </li>
          ))}
          {staged.map((item) => (
            <li key={item.key} className="relative overflow-hidden rounded-xl border border-dashed border-brand-300">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.preview} alt={item.file.name} className="h-28 w-full object-cover" />
              <button
                type="button"
                aria-label={`Remove ${item.file.name}`}
                onClick={() => {
                  URL.revokeObjectURL(item.preview);
                  onStagedChange(staged.filter((other) => other.key !== item.key));
                }}
                className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"
              >
                <Trash className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg"
          multiple
          className="hidden"
          onChange={(event) => void onPick(event.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={uploading}
          disabled={room <= 0}
          onClick={() => input.current?.click()}
        >
          <Plus className="h-4 w-4" />
          Add images
        </Button>
        <p className="helper-text">
          {total}/{POST_MAX_IMAGES} images. JPG or PNG, up to 5 MB each.
          {!postId && " Images are uploaded when you save."}
        </p>
      </div>

      <ConfirmDialog
        open={removeUrl !== null}
        onClose={() => setRemoveUrl(null)}
        onConfirm={() => void confirmRemove()}
        loading={removing}
        title="Remove this image?"
        description="The image is deleted from your post right away."
        confirmLabel="Remove image"
      />
    </div>
  );
}
