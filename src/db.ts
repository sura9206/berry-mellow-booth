import { openDB, type IDBPDatabase } from "idb";
import { blobToDataUrl, dataUrlToBlob } from "./codec";
import { choosePersisted, readMirror, sanitizePersisted, writeMirror } from "./persist";
import type { Persisted, StoredPhoto } from "./types";

const DB_NAME = "berry-mellow";
const DB_VERSION = 1;
const FULL_KEY = "berry-mellow-full-v1";

interface BoothDB {
  kv: { key: string; value: unknown };
  photos: { key: string; value: StoredPhoto };
}

interface PhotoJson {
  id: string;
  mime: "image/jpeg";
  width: number;
  height: number;
  createdAt: number;
  dataUrl: string;
}

interface Envelope {
  persisted: unknown;
  photos?: PhotoJson[];
}

export interface BoothStore {
  readonly kind: "indexeddb" | "localstorage";
  load(): Promise<Persisted | null>;
  save(data: Persisted): Promise<void>;
  savePhoto(photo: StoredPhoto): Promise<void>;
  getPhoto(id: string): Promise<StoredPhoto | null>;
  deletePhoto(id: string): Promise<void>;
  allPhotos(): Promise<StoredPhoto[]>;
  replaceAll(data: Persisted, photos: StoredPhoto[]): Promise<void>;
}

export async function openStore(): Promise<BoothStore> {
  try {
    if (typeof indexedDB === "undefined") throw new Error("no indexedDB");
    const db = await openDB<BoothDB>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains("kv")) database.createObjectStore("kv");
        if (!database.objectStoreNames.contains("photos")) {
          database.createObjectStore("photos", { keyPath: "id" });
        }
      },
    });
    await db.get("kv", "booth");
    return new IdbStore(db);
  } catch {
    return new LocalStore(globalThis.localStorage);
  }
}

export async function loadInitial(store: BoothStore, mirror: Persisted | null): Promise<Persisted> {
  let stored: Persisted | null = null;
  try {
    stored = await store.load();
  } catch {
    stored = null;
  }
  const chosen = choosePersisted(stored, mirror);
  const storedAt = stored?.savedAt ?? -1;
  const showCount = stored?.shows.length ?? -1;
  if (!stored || chosen.savedAt !== storedAt || chosen.shows.length !== showCount) {
    await store.save(chosen);
  }
  return chosen;
}

export class IdbStore implements BoothStore {
  readonly kind = "indexeddb" as const;

  constructor(private readonly db: IDBPDatabase<BoothDB>) {}

  async load(): Promise<Persisted | null> {
    return sanitizePersisted(await this.db.get("kv", "booth"));
  }

  async save(data: Persisted): Promise<void> {
    await this.db.put("kv", data, "booth");
  }

  async savePhoto(photo: StoredPhoto): Promise<void> {
    await this.db.put("photos", photo);
  }

  async getPhoto(id: string): Promise<StoredPhoto | null> {
    const photo = await this.db.get("photos", id);
    if (!photo || !(photo.blob instanceof Blob)) return null;
    return photo;
  }

  async deletePhoto(id: string): Promise<void> {
    await this.db.delete("photos", id);
  }

  async allPhotos(): Promise<StoredPhoto[]> {
    const photos = await this.db.getAll("photos");
    return photos.filter((photo) => photo.blob instanceof Blob);
  }

  async replaceAll(data: Persisted, photos: StoredPhoto[]): Promise<void> {
    const tx = this.db.transaction(["kv", "photos"], "readwrite");
    await tx.objectStore("photos").clear();
    for (const photo of photos) await tx.objectStore("photos").put(photo);
    await tx.objectStore("kv").put(data, "booth");
    await tx.done;
  }
}

export class LocalStore implements BoothStore {
  readonly kind = "localstorage" as const;

  constructor(private readonly storage: Storage) {}

  async load(): Promise<Persisted | null> {
    return this.read()?.persisted ?? null;
  }

  async save(data: Persisted): Promise<void> {
    const existing = this.read();
    this.write(data, existing?.photos ?? []);
  }

  async savePhoto(photo: StoredPhoto): Promise<void> {
    const existing = this.read();
    const photos = (existing?.photos ?? []).filter((item) => item.id !== photo.id);
    photos.push(await photoToJson(photo));
    const persisted = existing?.persisted ?? readMirror(this.storage) ?? emptyShell();
    this.write(persisted, photos);
  }

  async getPhoto(id: string): Promise<StoredPhoto | null> {
    const found = this.read()?.photos.find((photo) => photo.id === id);
    return found ? photoFromJson(found) : null;
  }

  async deletePhoto(id: string): Promise<void> {
    const existing = this.read();
    if (!existing) return;
    this.write(
      existing.persisted,
      existing.photos.filter((photo) => photo.id !== id),
    );
  }

  async allPhotos(): Promise<StoredPhoto[]> {
    return (this.read()?.photos ?? []).map(photoFromJson).filter((photo): photo is StoredPhoto => !!photo);
  }

  async replaceAll(data: Persisted, photos: StoredPhoto[]): Promise<void> {
    this.write(data, await Promise.all(photos.map(photoToJson)));
  }

  private read(): { persisted: Persisted; photos: PhotoJson[] } | null {
    try {
      const raw = this.storage.getItem(FULL_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Envelope;
      const persisted = sanitizePersisted(parsed.persisted);
      if (!persisted) return null;
      return { persisted, photos: Array.isArray(parsed.photos) ? parsed.photos : [] };
    } catch {
      return null;
    }
  }

  private write(data: Persisted, photos: PhotoJson[]): void {
    const envelope: Envelope = { persisted: data, photos };
    this.storage.setItem(FULL_KEY, JSON.stringify(envelope));
    writeMirror(data, this.storage);
  }
}

function emptyShell(): Persisted {
  return { version: 1, savedAt: 0, activeShowId: "", shows: [], leads: [], recentStyles: [] };
}

async function photoToJson(photo: StoredPhoto): Promise<PhotoJson> {
  return {
    id: photo.id,
    mime: "image/jpeg",
    width: photo.width,
    height: photo.height,
    createdAt: photo.createdAt,
    dataUrl: await blobToDataUrl(photo.blob),
  };
}

function photoFromJson(photo: PhotoJson): StoredPhoto | null {
  try {
    return {
      id: photo.id,
      mime: "image/jpeg",
      blob: dataUrlToBlob(photo.dataUrl),
      width: photo.width,
      height: photo.height,
      createdAt: photo.createdAt,
    };
  } catch {
    return null;
  }
}
