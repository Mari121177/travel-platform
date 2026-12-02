"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { api, assetUrl } from "@/lib/api/client";
import { getErrorMessage, getErrorMessages } from "@/lib/api/errors";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  formatMoney,
  type Activity,
  type DayDetail,
} from "../../../_lib/detail";
import { validateAmount } from "../../../_lib/forms";
import { idOf } from "../../../_lib/types";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

const MAX_IMAGES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const UUID =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

interface ActivityImage {
  id: string;
  url: string;
}

function readImages(raw: unknown): ActivityImage[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): ActivityImage[] => {
    if (typeof item === "string") {
      const id = item.match(UUID)?.[0];
      return id ? [{ id, url: item }] : [];
    }
    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const url = typeof record.url === "string" ? record.url : "";
      const id =
        typeof record.imageId === "string"
          ? record.imageId
          : typeof record.id === "string"
            ? record.id
            : (url.match(UUID)?.[0] ?? "");
      return url && id ? [{ id, url }] : [];
    }
    return [];
  });
}

interface ActivityPayload {
  name: string;
  description: string;
  time: string | null;
  cost: number | null;
  currency: string | null;
}

interface FormProps {
  initial: Activity | null;
  currencies: string[];
  onSubmit: (payload: ActivityPayload) => Promise<void>;
  onClose: () => void;
}

function ActivityFormModal({
  initial,
  currencies,
  onSubmit,
  onClose,
}: FormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
  const [cost, setCost] = useState(
    typeof initial?.cost === "number" ? String(initial.cost) : "",
  );
  const [currency, setCurrency] = useState(initial?.currency ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setServerErrors(null);

    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = "Name is required.";
    else if (name.trim().length > 100)
      errors.name = "Name must be 100 characters or fewer.";
    if (!description.trim()) errors.description = "Description is required.";
    else if (description.trim().length > 2000)
      errors.description = "Description must be 2000 characters or fewer.";

    const costError = validateAmount(cost, false);
    if (costError) errors.cost = costError;
    else if (cost.trim() && !currency)
      errors.currency = "Choose a currency for the cost.";
    else if (!cost.trim() && currency)
      errors.cost = "Enter the cost for this currency.";

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const hasCost = cost.trim() !== "";
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        time: time || null,
        cost: hasCost ? Number(cost) : null,
        currency: hasCost ? currency : null,
      });
      onClose();
    } catch (error) {
      setServerErrors(getErrorMessages(error));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : onClose())}
      title={initial ? "Edit activity" : "Add activity"}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="activity-form" loading={saving}>
            {initial ? "Save activity" : "Add activity"}
          </Button>
        </>
      }
    >
      <form
        id="activity-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Input
          label="Name"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          error={fieldErrors.name}
        />
        <Textarea
          label="Description"
          rows={3}
          value={description}
          maxLength={2000}
          onChange={(e) => setDescription(e.target.value)}
          error={fieldErrors.description}
        />
        <Input
          label="Time"
          optional
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Cost"
            optional
            type="number"
            min="0"
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            error={fieldErrors.cost}
          />
          <Select
            label="Currency"
            optional
            placeholder="No cost"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            error={fieldErrors.currency}
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </Select>
        </div>
        {serverErrors && (
          <div role="alert" className="space-y-1 text-sm text-red-700">
            {serverErrors.map((message, index) => (
              <p key={index}>{message}</p>
            ))}
          </div>
        )}
      </form>
    </Modal>
  );
}

interface Props {
  itineraryId: string;
  day: DayDetail;
  currencies: string[];
  onChanged: () => Promise<void>;
}

export function ActivitiesSection({
  itineraryId,
  day,
  currencies,
  onChanged,
}: Props) {
  const activities = day.activities ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [toDelete, setToDelete] = useState<Activity | null>(null);
  const [imageToDelete, setImageToDelete] = useState<{
    activity: Activity;
    image: ActivityImage;
  } | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<Activity | null>(null);

  async function submitActivity(payload: ActivityPayload) {
    if (editing) {
      await api.patch(`/activities/${idOf(editing)}`, payload);
    } else {
      await api.post(
        `/itineraries/${itineraryId}/days/${day._id}/activities`,
        payload,
      );
    }
    await onChanged();
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const activity = uploadTarget.current;
    if (!file || !activity) return;

    setUploadError(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setUploadError("Only JPG or PNG images are allowed.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("Images must be 5 MB or smaller.");
      return;
    }

    setUploadingId(idOf(activity));
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api.upload(`/activities/${idOf(activity)}/images`, formData);
      await onChanged();
    } catch (error) {
      setUploadError(getErrorMessage(error));
    } finally {
      setUploadingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-slate-700">Activities</h4>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add activity
        </Button>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => void handleFile(e)}
      />

      {uploadError && (
        <p role="alert" className="text-sm text-red-700">
          {uploadError}
        </p>
      )}

      {activities.length === 0 ? (
        <p className="text-sm text-slate-500">No activities yet.</p>
      ) : (
        <ul className="space-y-3">
          {activities.map((activity, index) => {
            const activityId = idOf(activity);
            const images = readImages(activity.images);
            return (
              <li
                key={activityId || index}
                className="space-y-2 rounded-xl bg-slate-50 px-3 py-3 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium text-ink">
                    {activity.time ? `${activity.time} · ` : ""}
                    {activity.name}
                  </span>
                  {typeof activity.cost === "number" && (
                    <span className="shrink-0 text-slate-600">
                      {formatMoney(activity.cost, activity.currency)}
                    </span>
                  )}
                </div>
                {activity.description && (
                  <p className="text-slate-600">{activity.description}</p>
                )}

                {images.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {images.map((image) => (
                      <li key={image.id} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={assetUrl(image.url)}
                          alt={`${activity.name} photo`}
                          className="h-20 w-20 rounded-lg object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Remove image"
                          className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-white text-red-700 shadow ring-1 ring-red-200 hover:bg-red-50"
                          onClick={() =>
                            setImageToDelete({ activity, image })
                          }
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(activity);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={images.length >= MAX_IMAGES}
                    loading={uploadingId === activityId}
                    onClick={() => {
                      uploadTarget.current = activity;
                      fileInput.current?.click();
                    }}
                  >
                    {images.length >= MAX_IMAGES
                      ? "Image limit reached"
                      : "Add image"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-300 text-red-700 hover:bg-red-50"
                    onClick={() => setToDelete(activity)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {formOpen && (
        <ActivityFormModal
          key={editing ? idOf(editing) : "new"}
          initial={editing}
          currencies={currencies}
          onSubmit={submitActivity}
          onClose={() => setFormOpen(false)}
        />
      )}

      <ConfirmDeleteModal
        open={toDelete !== null}
        title="Delete this activity?"
        description={
          toDelete
            ? `"${toDelete.name}" and its images will be permanently removed.`
            : ""
        }
        confirmLabel="Delete activity"
        onConfirm={async () => {
          if (!toDelete) return;
          await api.delete(`/activities/${idOf(toDelete)}`);
          await onChanged();
        }}
        onClose={() => setToDelete(null)}
      />

      <ConfirmDeleteModal
        open={imageToDelete !== null}
        title="Remove this image?"
        description="The image file will be deleted from the activity."
        confirmLabel="Remove image"
        onConfirm={async () => {
          if (!imageToDelete) return;
          await api.delete(
            `/activities/${idOf(imageToDelete.activity)}/images/${imageToDelete.image.id}`,
          );
          await onChanged();
        }}
        onClose={() => setImageToDelete(null)}
      />
    </div>
  );
}