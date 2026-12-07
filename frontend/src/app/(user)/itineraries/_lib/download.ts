import { refreshSession } from "@/lib/api/client";
import { defaultMessageForStatus } from "@/lib/api/errors";

export async function downloadFile(path: string, fallbackName: string) {
  const request = () =>
    fetch(`/api${path}`, {
      credentials: "same-origin",
      headers: { Accept: "application/pdf" },
    });

  let response = await request();
  if (response.status === 401 && (await refreshSession())) {
    response = await request();
  }
  if (!response.ok) throw new Error(defaultMessageForStatus(response.status));

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const name = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? fallbackName;

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}