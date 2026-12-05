"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Plus, Trash, X } from "@/components/ui/icons";
import { assetUrl } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import type { ReferenceCity, ReferenceCountry } from "@/lib/types";
import { getCities, getCountries, updateHotelProfile, uploadImage, type Hotel } from "../_lib/api";

const MAX_PHOTOS = 5; // GEN-08
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const PHOTO_TYPES = ["image/jpeg", "image/png"];

interface FormState {
  name: string;
  address: string;
  cityId: string;
  description: string;
  starClass: string; // "" = not rated
  amenities: string[];
  photos: string[];
}

type FieldErrors = Partial<Record<keyof FormState, string>>;

function fromHotel(h: Hotel): FormState {
  return {
    name: h.name,
    address: h.address,
    cityId: h.cityId,
    description: h.description ?? "",
    starClass: h.starClass ? String(h.starClass) : "",
    amenities: [...h.amenities],
    photos: [...h.photos],
  };
}

// Same limits as the backend DTO (UX only; the backend checks again)
function validate(f: FormState): FieldErrors {
  const e: FieldErrors = {};
  if (!f.name.trim()) e.name = "Enter the hotel name.";
  else if (f.name.length > 150) e.name = "Keep the name under 150 characters.";
  if (!f.address.trim()) e.address = "Enter the address.";
  else if (f.address.length > 300) e.address = "Keep the address under 300 characters.";
  if (!f.cityId) e.cityId = "Choose the city.";
  if (f.description.length > 2000) e.description = "Keep the description under 2000 characters.";
  return e;
}

export function ProfileForm({ hotel, onSaved }: { hotel: Hotel; onSaved: (h: Hotel) => void }) {
  const [form, setForm] = useState<FormState>(() => fromHotel(hotel));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [amenityDraft, setAmenityDraft] = useState("");

  const [cities, setCities] = useState<ReferenceCity[]>([]);
  const [countries, setCountries] = useState<ReferenceCountry[]>([]);

  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  // City list for the dropdown ("Cairo, Egypt")
  useEffect(() => {
    Promise.all([getCities(), getCountries()])
      .then(([ci, co]) => {
        setCities(ci.data);
        setCountries(co.data);
      })
      .catch(() => setErrors((e) => ({ ...e, cityId: "Couldn't load the city list. Refresh the page." })));
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSaved(false);
  }

  // ---------- Amenities (type + Enter, or the Add button) ----------
  function addAmenity() {
    const value = amenityDraft.trim().toLowerCase();
    if (value && !form.amenities.includes(value)) update("amenities", [...form.amenities, value]);
    setAmenityDraft("");
  }
  function onAmenityKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault(); // don't submit the whole form
      addAmenity();
    }
  }

  // ---------- Photos (GEN-08: JPG/PNG, 5 MB, max 5) ----------
  async function onPickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    setPhotoError(null);
    if (!PHOTO_TYPES.includes(file.type)) return setPhotoError("Only JPG and PNG images are allowed.");
    if (file.size > MAX_PHOTO_BYTES) return setPhotoError("The image must be 5 MB or smaller.");
    if (form.photos.length >= MAX_PHOTOS) return setPhotoError(`A hotel can have up to ${MAX_PHOTOS} photos.`);

    setUploading(true);
    try {
      const uploaded = await uploadImage(file);
      update("photos", [...form.photos, uploaded.url]);
    } catch (err) {
      setPhotoError(getErrorMessages(err).join(" "));
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(url: string) {
    update("photos", form.photos.filter((p) => p !== url));
  }

  function makeCover(url: string) {
    update("photos", [url, ...form.photos.filter((p) => p !== url)]);
  }

  // ---------- Save ----------
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    setSaveError(null);
    try {
      const updated = await updateHotelProfile(hotel._id, {
        name: form.name.trim(),
        address: form.address.trim(),
        cityId: form.cityId,
        description: form.description.trim(),
        starClass: form.starClass ? Number(form.starClass) : undefined,
        amenities: form.amenities,
        photos: form.photos,
      });
      onSaved(updated);
      setForm(fromHotel(updated));
      setSaved(true);
    } catch (err) {
      setSaveError(getErrorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  const countryName = (code: string) => countries.find((c) => c.code === code)?.name ?? code;

  // Are there edits that aren't saved yet?
  const dirty = JSON.stringify(form) !== JSON.stringify(fromHotel(hotel));

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate>
        <CardHeader>
          <CardTitle>Hotel details</CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          {saved && (
            <Alert variant="success" onDismiss={() => setSaved(false)}>
              Your hotel details were saved.
            </Alert>
          )}
          {saveError && (
            <Alert variant="error" title="Couldn't save" onDismiss={() => setSaveError(null)}>
              {saveError.join(" ")}
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Hotel name" value={form.name} onChange={(e) => update("name", e.target.value)} error={errors.name} />
            <Select
              label="Star class"
              value={form.starClass}
              onChange={(e) => update("starClass", e.target.value)}
            >
              <option value="">Not rated</option>
              {[1, 2, 3, 4, 5].map((s) => (
                <option key={s} value={s}>
                  {s} {s === 1 ? "star" : "stars"}
                </option>
              ))}
            </Select>
            <Input label="Address" value={form.address} onChange={(e) => update("address", e.target.value)} error={errors.address} />
            <Select
              label="City"
              value={form.cityId}
              onChange={(e) => update("cityId", e.target.value)}
              error={errors.cityId}
              hint="Changing the city also changes the country."
            >
              {/* Keep the current city even before the list loads */}
              {cities.length === 0 && <option value={form.cityId}>{form.cityId}</option>}
              {cities.map((c) => (
                <option key={c.cityId} value={c.cityId}>
                  {c.name}, {countryName(c.countryCode)}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            label="Description"
            optional
            rows={5}
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            error={errors.description}
            hint={`${form.description.length} / 2000 characters`}
          />

          {/* Amenities */}
          <div>
            <p className="field-label">Amenities</p>
            <div className="flex gap-2">
              <Input
                aria-label="New amenity"
                placeholder="e.g. wifi, pool, parking"
                value={amenityDraft}
                onChange={(e) => setAmenityDraft(e.target.value)}
                onKeyDown={onAmenityKey}
              />
              <Button type="button" variant="outline" onClick={addAmenity} disabled={!amenityDraft.trim()}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
            {form.amenities.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {form.amenities.map((a) => (
                  <li key={a} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm text-brand-700 ring-1 ring-inset ring-brand-200">
                    {a}
                    <button
                      type="button"
                      onClick={() => update("amenities", form.amenities.filter((x) => x !== a))}
                      aria-label={`Remove ${a}`}
                      className="rounded-full p-1 hover:bg-brand-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="helper-text">No amenities yet.</p>
            )}
          </div>

          {/* Photos */}
          <div>
            <p className="field-label">
              Photos <span className="font-normal text-slate-400">({form.photos.length} / {MAX_PHOTOS})</span>
            </p>
            <p className="helper-text mb-3 mt-0">JPG or PNG, up to 5 MB each. The first photo is the cover in search results.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {form.photos.map((url, i) => (
                <div key={url} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-brand-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={assetUrl(url)} alt={`Hotel photo ${i + 1}`} className="h-full w-full object-cover" />
                  {i === 0 && (
                    <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-ink">Cover</span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/60 to-transparent p-2">
                    {i !== 0 ? (
                      <button type="button" onClick={() => makeCover(url)} className="rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-ink hover:bg-white">
                        Make cover
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(url)}
                      aria-label={`Remove photo ${i + 1}`}
                      className="rounded-md bg-white/90 p-1.5 text-red-600 hover:bg-white"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {form.photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading}
                  className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-sm font-medium text-brand-600 transition hover:border-brand-300 hover:bg-brand-50 disabled:cursor-wait disabled:opacity-60"
                >
                  <Plus className="h-5 w-5" />
                  {uploading ? "Uploading…" : "Add photo"}
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png" className="hidden" onChange={onPickPhoto} />
            {photoError && <p className="error-text">{photoError}</p>}
            {form.photos.length !== hotel.photos.length && (
              <p className="helper-text">Photo changes are saved when you press &quot;Save details&quot;.</p>
            )}
          </div>
        </CardContent>

        <CardFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(fromHotel(hotel));
              setErrors({});
              setSaved(false);
            }}
            disabled={saving || !dirty}
          >
            Discard changes
          </Button>
          <Button type="submit" loading={saving} disabled={uploading}>
            Save details
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}