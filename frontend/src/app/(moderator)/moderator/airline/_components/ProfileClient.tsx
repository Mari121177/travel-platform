"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { assetUrl } from "@/lib/api/client";
import { getErrorMessages } from "@/lib/api/errors";
import { initials } from "@/lib/utils";
import { updateAirline, uploadImage, type Airline, type AirlineProfileInput } from "../_lib/api";
import { WithAirline } from "./WithAirline";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

export function ProfileClient() {
  return (
    <WithAirline>
      {({ airline, airlineId, reload }) => (
        <ProfileForm airline={airline} airlineId={airlineId} reload={reload} />
      )}
    </WithAirline>
  );
}

function ProfileForm({
  airline,
  airlineId,
  reload,
}: {
  airline: Airline;
  airlineId: string;
  reload: () => void;
}) {
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [logoUrl, setLogoUrl] = useState(airline.logoUrl ?? "");
  const [errors, setErrors] = useState<{ name?: string; code?: string }>({});
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty =
    name.trim() !== airline.name ||
    code.trim().toUpperCase() !== airline.code ||
    logoUrl !== (airline.logoUrl ?? "");

  async function onPickLogo(file: File | undefined) {
    if (!file) return;
    setSaved(false);
    setMessages([]);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setMessages(["The logo must be a JPG or PNG image."]);
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setMessages(["The logo must be 5 MB or smaller."]);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadImage(file);
      setLogoUrl(uploaded.url);
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    setMessages([]);

    const nextErrors: { name?: string; code?: string } = {};
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.name = "Enter a name between 2 and 100 characters";
    }
    if (!/^[A-Z0-9]{2}$/.test(trimmedCode)) {
      nextErrors.code = "The code must be 2 letters or digits (IATA)";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const body: AirlineProfileInput = {};
    if (trimmedName !== airline.name) body.name = trimmedName;
    if (trimmedCode !== airline.code) body.code = trimmedCode;
    if (logoUrl !== (airline.logoUrl ?? "")) body.logoUrl = logoUrl;

    setSaving(true);
    try {
      await updateAirline(airlineId, body);
      setSaved(true);
      reload();
    } catch (error) {
      setMessages(getErrorMessages(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto max-w-2xl space-y-6">
      {!airline.isActive && (
        <Alert variant="warning" title="Your airline is deactivated">
          It is hidden from search until an administrator reactivates it.
        </Alert>
      )}
      {saved && <Alert variant="success">Airline profile saved.</Alert>}
      {messages.length > 0 && (
        <Alert variant="error" title="We could not save your changes">
          <ul className="list-disc pl-4">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Airline profile</CardTitle>
          <CardDescription>The name, code and logo passengers see.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Input
            id="airline-name"
            label="Airline name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            error={errors.name}
          />
          <Input
            id="airline-code"
            label="IATA code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            maxLength={2}
            hint="Two letters or digits, for example MS"
            error={errors.code}
          />

          <div>
            <p className="field-label">Logo</p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={assetUrl(logoUrl)}
                  alt="Airline logo preview"
                  className="h-20 w-20 rounded-xl border border-slate-200 bg-white object-contain"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-brand-50 text-xl font-bold text-brand-700">
                  {initials(name || airline.name)}
                </div>
              )}
              <div className="space-y-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(event) => void onPickLogo(event.target.files?.[0])}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={uploading}
                    onClick={() => fileInput.current?.click()}
                  >
                    {logoUrl ? "Replace logo" : "Upload logo"}
                  </Button>
                  {logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setLogoUrl("")}
                      disabled={uploading}
                    >
                      Remove logo
                    </Button>
                  )}
                </div>
                <p className="helper-text">One logo per airline. JPG or PNG, up to 5 MB.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={saving} disabled={!dirty || uploading}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
