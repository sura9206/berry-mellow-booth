import { blobToDataUrl, dataUrlToBlob } from "./codec";
import { choosePersisted, sanitizePersisted } from "./persist";
import type { Persisted, StoredPhoto } from "./types";

export interface ParsedBackup {
  persisted: Persisted;
  photos: StoredPhoto[];
  leadCount: number;
  photoCount: number;
}

interface PhotoJson {
  id?: unknown;
  width?: unknown;
  height?: unknown;
  createdAt?: unknown;
  dataUrl?: unknown;
}

export async function buildBackup(data: Persisted, photos: StoredPhoto[]): Promise<string> {
  const used = new Set(data.leads.map((lead) => lead.photoId).filter((id): id is string => !!id));
  const payload = {
    app: "berry-mellow-booth",
    version: 1,
    exportedAt: new Date().toISOString(),
    savedAt: data.savedAt,
    activeShowId: data.activeShowId,
    shows: data.shows,
    leads: data.leads,
    recentStyles: data.recentStyles,
    photos: await Promise.all(
      photos
        .filter((photo) => used.has(photo.id))
        .map(async (photo) => ({
          id: photo.id,
          mime: "image/jpeg" as const,
          width: photo.width,
          height: photo.height,
          createdAt: photo.createdAt,
          dataUrl: await blobToDataUrl(photo.blob),
        })),
    ),
  };
  return JSON.stringify(payload);
}

export function parseBackup(raw: string): { ok: true; value: ParsedBackup } | { ok: false; message: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { ok: false, message: "That file isn't a Berry Mellow backup." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, message: "That file isn't a Berry Mellow backup." };
  }
  const record = parsed as { app?: unknown; version?: unknown; photos?: unknown };
  if (record.app !== "berry-mellow-booth") {
    return { ok: false, message: "That file isn't a Berry Mellow backup." };
  }
  if (record.version !== 1) {
    return { ok: false, message: "This backup version isn't supported." };
  }
  const persisted = sanitizePersisted(parsed);
  if (!persisted) return { ok: false, message: "That file isn't a Berry Mellow backup." };
  const photos: StoredPhoto[] = [];
  if (Array.isArray(record.photos)) {
    for (const item of record.photos) {
      const photo = photoFromJson(item as PhotoJson);
      if (photo) photos.push(photo);
    }
  }
  const chosen = choosePersisted(persisted, null);
  return {
    ok: true,
    value: {
      persisted: { ...chosen, savedAt: persisted.savedAt },
      photos,
      leadCount: chosen.leads.length,
      photoCount: photos.length,
    },
  };
}

function photoFromJson(item: PhotoJson): StoredPhoto | null {
  if (!item || typeof item.id !== "string" || !item.id) return null;
  if (typeof item.dataUrl !== "string" || !item.dataUrl.startsWith("data:image/jpeg")) return null;
  if (item.dataUrl.length > 3_000_000) return null;
  try {
    const blob = dataUrlToBlob(item.dataUrl);
    return {
      id: item.id,
      mime: "image/jpeg",
      blob,
      width: typeof item.width === "number" ? item.width : 0,
      height: typeof item.height === "number" ? item.height : 0,
      createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}
