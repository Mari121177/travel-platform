"use client";

import { useState } from "react";
import { X } from "@/components/ui/icons";
import { addTag } from "@/lib/blog/format";
import { POST_MAX_TAGS, POST_TAG_MAX } from "@/lib/blog/constants";

// BLG-08: up to 5 tags, 30 characters each, saved in lower case
export function TagInput({
  id,
  tags,
  onChange,
  text,
  onTextChange,
}: {
  id: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  text: string;
  onTextChange: (value: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  function commit(raw: string) {
    const result = addTag(tags, raw);
    setError(result.error);
    if (!result.error) {
      onChange(result.tags);
      onTextChange("");
    }
  }

  return (
    <div>
      <label htmlFor={id} className="field-label">
        Tags
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        {tags.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
            #{tag}
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              onClick={() => onChange(tags.filter((item) => item !== tag))}
              className="rounded-full p-0.5 hover:bg-brand-100"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          onChange={(event) => {
            const value = event.target.value;
            if (value.endsWith(",")) commit(value.slice(0, -1));
            else onTextChange(value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(text);
            }
          }}
          onBlur={() => {
            if (text.trim()) commit(text);
          }}
          maxLength={POST_TAG_MAX + 1}
          disabled={tags.length >= POST_MAX_TAGS}
          placeholder={tags.length >= POST_MAX_TAGS ? "Maximum reached" : "Type a tag and press Enter"}
          className="min-w-[10rem] flex-1 border-0 bg-transparent p-1 text-sm outline-none placeholder:text-slate-400"
        />
      </div>
      {error ? (
        <p className="error-text mt-1" role="alert">
          {error}
        </p>
      ) : (
        <p className="helper-text mt-1">
          {tags.length}/{POST_MAX_TAGS} tags, up to {POST_TAG_MAX} characters each.
        </p>
      )}
    </div>
  );
}
