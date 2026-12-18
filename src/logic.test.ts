import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildBackup, parseBackup } from "./backup";
import { buyerTotals, fittedSize, lineDollars, linePcs, pcsPerPack } from "./calc";
import { leadsCsv, orderLinesCsv, toCsv } from "./csv";
import { LocalStore } from "./db";
import { blankLead } from "./factories";
import { matchesLead } from "./filter";
import { PACKS } from "./labels";
import { choosePersisted, emptyPersisted, readMirror, SEEDED_SHOWS, writeMirror } from "./persist";
import { findLatestLine, touchRecent } from "./recent";
import { leadSummary } from "./summary";
import type { Lead, OrderLine, Persisted, StoredPhoto } from "./types";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

function line(patch: Partial<OrderLine> = {}): OrderLine {
  return {
    id: "line-1",
    styleNumber: "BM2410",
    color: "Blush",
    packId: "6pc-321",
    customPcs: 6,
    packs: 2,
    unitPrice: 28,
    delivery: "pre-order",
    ...patch,
  };
}

function lead(patch: Partial<Lead> = {}): Lead {
  const base = blankLead("la-market-jan-2027", 1_700_000_000_000);
  return {
    ...base,
    id: "lead-1",
    boutique: "한남 에디트",
    buyerName: "Mina Park",
    email: "mina@example.com",
    phone: "213-555-0101",
    cityState: "Los Angeles, CA",
    tier: "A",
    notes: 'loves "blush", and the fit',
    lines: [line(), line({ id: "blank", styleNumber: "", packs: 9, unitPrice: 100 })],
    ...patch,
  };
}

describe("packs and totals", () => {
  it("uses the booth pack sizes and ignores blank style lines", () => {
    expect(PACKS["6pc-321"].label).toBe("6pc (3S/2M/1L)");
    expect(PACKS["222"].label).toBe("2-2-2 (6pc)");
    expect(PACKS["111"].label).toBe("1-1-1 Test (3pc)");
    expect(pcsPerPack(line({ packId: "222" }))).toBe(6);
    expect(pcsPerPack(line({ packId: "111" }))).toBe(3);
    expect(pcsPerPack(line({ packId: "custom", customPcs: 4 }))).toBe(4);
    const totals = buyerTotals(lead().lines);
    expect(totals).toEqual({ packs: 2, pcs: 12, dollars: 336 });
    expect(linePcs(line())).toBe(12);
    expect(lineDollars(line())).toBe(336);
  });

  it("fits a photo inside the long edge", () => {
    expect(fittedSize(2000, 1000, 1280)).toEqual({ width: 1280, height: 640 });
    expect(fittedSize(400, 300, 1280)).toEqual({ width: 400, height: 300 });
  });
});

describe("csv", () => {
  it("starts with a UTF-8 BOM and keeps Korean text", async () => {
    const csv = leadsCsv("LA Market Jan 2027 (1/11–13)", [lead({ boutique: "한남 에디트, LLC" })]);
    const bytes = new Uint8Array(await new Blob([csv]).arrayBuffer());
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("한남");
    expect(csv).toContain("A - Hot / Order");
    expect(csv).toContain("Pre-Order SS27");
    expect(csv).toContain('"한남 에디트, LLC"');
    expect(csv).toContain('"loves ""blush"", and the fit"');
    expect(csv).toContain("336.00");
    expect(csv.toLowerCase()).not.toMatch(/\bcogs\b|\bmargin\b|\bmarkup\b|\bcost\b/);
  });

  it("writes one order row per counted style line", () => {
    const csv = orderLinesCsv("Dallas Jan 2027 (1/19–22)", [
      lead({
        lines: [
          line({ styleNumber: "BM2410", color: "Blush" }),
          line({ id: "line-2", styleNumber: "BM2418", color: "Ivory", packId: "111", packs: 1, unitPrice: 32, delivery: "at-once" }),
          line({ id: "empty", styleNumber: "" }),
        ],
      }),
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const rows = csv.trim().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain("BM2410");
    expect(rows[1]).toContain("6pc (3S/2M/1L)");
    expect(rows[2]).toContain("1-1-1 Test (3pc)");
    expect(rows[2]).toContain("At-Once");
    expect(csv).not.toContain("empty");
  });

  it("quotes commas, quotes, and line breaks", () => {
    expect(toCsv(["Note"], [["a,b"], ['say "hi"'], ["line\nbreak"]])).toBe('\uFEFFNote\r\n"a,b"\r\n"say ""hi"""\r\n"line\nbreak"\r\n');
  });
});

describe("summary and search", () => {
  it("copies a plain-text buyer summary", () => {
    const text = leadSummary("LA Market Jan 2027 (1/11–13)", lead());
    expect(text).toContain("Berry Mellow");
    expect(text).toContain("한남 에디트");
    expect(text).toContain("BM2410 · Blush · 6pc (3S/2M/1L)");
    expect(text).toContain("Total: 2 packs · 12 pcs · $336");
    expect(text.toLowerCase()).not.toMatch(/\bcogs\b|\bmargin\b|\bmarkup\b|\bcost\b/);
  });

  it("searches boutique, style, and notes", () => {
    const buyer = lead();
    expect(matchesLead(buyer, "A", "한남")).toBe(true);
    expect(matchesLead(buyer, "B", "한남")).toBe(false);
    expect(matchesLead(buyer, "all", "bm2410")).toBe(true);
    expect(matchesLead(buyer, "pre-order", "")).toBe(true);
    expect(matchesLead(buyer, "at-once", "")).toBe(false);
    expect(matchesLead({ ...buyer, intent: "both" }, "at-once", "")).toBe(true);
  });

  it("remembers recent styles without duplicating case", () => {
    const once = touchRecent([], "la-market-jan-2027", "bm2410", 10);
    const twice = touchRecent(once, "la-market-jan-2027", "BM2410", 20);
    expect(twice).toHaveLength(1);
    expect(twice[0]?.styleNumber).toBe("BM2410");
    expect(twice[0]?.uses).toBe(2);
    const found = findLatestLine([lead()], "la-market-jan-2027", "bm2410");
    expect(found?.color).toBe("Blush");
  });
});

describe("persistence", () => {
  it("seeds the three markets and prefers the newer copy", () => {
    const seeded = choosePersisted(null, null);
    expect(seeded.shows.map((show) => show.name)).toEqual([
      "LA Market Jan 2027 (1/11–13)",
      "Dallas Jan 2027 (1/19–22)",
      "MAGIC LV Feb 2027 (2/16–18)",
    ]);
    expect(seeded.activeShowId).toBe("la-market-jan-2027");
    const older = emptyPersisted(10);
    const newer: Persisted = {
      ...older,
      savedAt: 50,
      leads: [lead()],
      shows: [{ id: "pop-up", name: "Pop-up", custom: true, createdAt: 40 }],
    };
    const chosen = choosePersisted(older, newer);
    expect(chosen.leads).toHaveLength(1);
    expect(chosen.shows.map((show) => show.id)).toEqual([
      ...SEEDED_SHOWS.map((show) => show.id),
      "pop-up",
    ]);
  });

  it("round-trips leads and photos through local storage", async () => {
    const storage = new MemoryStorage();
    const store = new LocalStore(storage);
    const data = choosePersisted(null, null);
    data.leads = [lead()];
    data.savedAt = 80;
    await store.save(data);
    expect((await store.load())?.leads[0]?.boutique).toBe("한남 에디트");
    const photo: StoredPhoto = {
      id: "pic-1",
      mime: "image/jpeg",
      blob: new Blob([Uint8Array.from([1, 2, 3, 4])], { type: "image/jpeg" }),
      width: 12,
      height: 8,
      createdAt: 90,
    };
    await store.savePhoto(photo);
    const loaded = await store.getPhoto("pic-1");
    expect(loaded?.blob.size).toBe(4);
    expect(readMirror(storage)?.savedAt).toBe(80);
    const replaced = { ...data, savedAt: 100, leads: [] };
    await store.replaceAll(replaced, []);
    expect(await store.getPhoto("pic-1")).toBeNull();
    expect((await store.load())?.leads).toEqual([]);
    writeMirror(data, storage);
    expect(readMirror(storage)?.leads).toHaveLength(1);
  });

  it("restores a JSON backup with a photo", async () => {
    const photo: StoredPhoto = {
      id: "pic-2",
      mime: "image/jpeg",
      blob: new Blob([Uint8Array.from([9, 8, 7])], { type: "image/jpeg" }),
      width: 20,
      height: 10,
      createdAt: 5,
    };
    const data = choosePersisted(null, null);
    data.leads = [lead({ photoId: "pic-2" })];
    const raw = await buildBackup(data, [photo]);
    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.leadCount).toBe(1);
    expect(parsed.value.photoCount).toBe(1);
    expect(parsed.value.photos[0]?.blob.size).toBe(3);
    expect(parsed.value.persisted.leads[0]?.boutique).toContain("한남");
    expect(parseBackup("{").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: "other", version: 1 })).ok).toBe(false);
  });
});

describe("screen copy", () => {
  it("does not mention internal pricing words", () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const files = walk(root).filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"));
    const forbidden = [/\bcogs\b/i, /\bmargin\b/i, /\bmarkup\b/i, /\bcost\b/i];
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const pattern of forbidden) {
        if (pattern.test(text)) hits.push(`${file} ${pattern}`);
      }
    }
    const html = readFileSync(join(root, "../index.html"), "utf8");
    for (const pattern of forbidden) {
      if (pattern.test(html)) hits.push(`index.html ${pattern}`);
    }
    // Public docs and AI-assistant guidance are published too, so scan them as well.
    for (const doc of ["../README.md", "../CLAUDE.md"]) {
      const path = join(root, doc);
      let text: string;
      try {
        text = readFileSync(path, "utf8");
      } catch {
        continue;
      }
      for (const pattern of forbidden) {
        if (pattern.test(text)) hits.push(`${doc} ${pattern}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name === "dist") return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
