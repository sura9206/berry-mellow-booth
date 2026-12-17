import { useEffect, useState } from "react";
import type { StoredPhoto } from "./types";

const urls = new Map<string, string>();

export function dropPhotoUrl(id: string): void {
  const url = urls.get(id);
  if (!url) return;
  URL.revokeObjectURL(url);
  urls.delete(id);
}

export function clearPhotoUrls(): void {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}

export function usePhotoUrl(
  photoId: string | null,
  photoVersion: number,
  getPhoto: (id: string) => Promise<StoredPhoto | null>,
): string | null {
  const [url, setUrl] = useState<string | null>(photoId ? urls.get(photoId) ?? null : null);

  useEffect(() => {
    if (!photoId) {
      setUrl(null);
      return;
    }
    const cached = urls.get(photoId);
    if (cached) {
      setUrl(cached);
      return;
    }
    let cancelled = false;
    void getPhoto(photoId).then((photo) => {
      if (cancelled || !photo) return;
      const next = URL.createObjectURL(photo.blob);
      urls.set(photoId, next);
      setUrl(next);
    });
    return () => {
      cancelled = true;
    };
  }, [photoId, photoVersion, getPhoto]);

  return url;
}
