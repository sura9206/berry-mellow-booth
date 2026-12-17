import { expect, test, type Page } from "@playwright/test";

test("works offline after the shell is cached", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/berry-mellow-booth/");
  await expect(page.getByRole("heading", { name: "Berry Mellow" })).toBeVisible();
  await expect(page.getByRole("button", { name: /LA Market Jan 2027/ })).toBeVisible();
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute("content", "default");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Berry Mellow");

  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toContain("manifest.webmanifest");
  const manifest = await (await page.request.get(new URL(href ?? "", page.url()).toString())).json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.short_name).toBe("Berry Mellow");
  expect(manifest.start_url).toBe("./");
  expect(manifest.scope).toBe("./");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  for (const icon of manifest.icons) {
    expect(icon.src.startsWith("./")).toBe(true);
    const iconResponse = await page.request.get(new URL(icon.src, new URL(href ?? "", page.url()).toString()).toString());
    expect(iconResponse.ok()).toBe(true);
  }
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return { scope: reg.scope, script: reg.active?.scriptURL ?? "" };
  });
  expect(sw.scope).toBe("http://127.0.0.1:4173/berry-mellow-booth/");
  expect(sw.script).toBe("http://127.0.0.1:4173/berry-mellow-booth/sw.js");

  await expect(page.locator('[data-sw-active="true"]')).toBeVisible();
  await expect(page.getByText("Offline Ready")).toBeVisible();

  await page.getByRole("button", { name: "New lead" }).click();
  const before = await page.locator(".app").getAttribute("data-save-gen");
  await page.getByLabel("Boutique / Store Name").fill("한남 에디트");
  await page.getByRole("button", { name: "A - Hot / Order" }).click();
  await page.getByLabel("Buyer Name").fill("Mina Park");
  await page.getByLabel("Style #").fill("BM2410");
  await page.getByLabel("Color").fill("Blush");
  await page.getByLabel("# of Packs").fill("2");
  await page.getByLabel("Unit Show Price ($)").fill("28");
  await expect(page.locator(".bar-total")).toContainText("2 packs");
  await expect(page.locator(".bar-total")).toContainText("12 pcs");
  await expect(page.locator(".bar-total")).toContainText("$336");
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-order.png" });
  await page.locator(".style-card").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-styles.png" });
  await expect.poll(async () => page.locator(".app").getAttribute("data-save-gen")).not.toBe(before);

  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect(page.getByText("Summary copied")).toBeVisible();
  const summary = await page.evaluate(() => navigator.clipboard.readText());
  expect(summary).toContain("한남 에디트");
  expect(summary).toContain("BM2410");
  expect(summary).toContain("$336");
  expect(summary.toLowerCase()).not.toMatch(/\bcogs\b|\bmargin\b|\bcost\b/);

  const names = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("berry-mellow");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return await new Promise<string[]>((resolve, reject) => {
      const request = db.transaction("kv", "readonly").objectStore("kv").get("booth");
      request.onsuccess = () => {
        const leads = (request.result?.leads ?? []) as Array<{ boutique: string }>;
        resolve(leads.map((item) => item.boutique));
      };
      request.onerror = () => reject(request.error);
    });
  });
  expect(names).toContain("한남 에디트");
  expect(await page.locator(".app").getAttribute("data-storage")).toBe("indexeddb");

  await page.reload();
  await expect(page.getByText("한남 에디트")).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Offline Mode")).toBeVisible();
  await expect(page.getByText("한남 에디트")).toBeVisible();
  await page.getByRole("button", { name: "New lead" }).click();
  const offlineBefore = await page.locator(".app").getAttribute("data-save-gen");
  await page.getByLabel("Boutique / Store Name").fill("Offline Buyer");
  await expect.poll(async () => page.locator(".app").getAttribute("data-save-gen")).not.toBe(offlineBefore);
  await page.getByRole("button", { name: "All buyers" }).click();
  await page.reload();
  await expect(page.getByText("Offline Mode")).toBeVisible();
  await expect(page.getByText("Offline Buyer")).toBeVisible();
  await expect(page.getByText("한남 에디트")).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-offline.png" });
  await context.setOffline(false);
});

test("exports UTF-8 CSVs and restores a backup", async ({ page }) => {
  await page.goto("/berry-mellow-booth/");
  await page.getByRole("button", { name: "New lead" }).click();
  await page.getByLabel("Boutique / Store Name").fill("서울 부티크");
  await page.getByLabel("Buyer Name").fill("김민아");
  await page.getByRole("textbox", { name: "Notes", exact: true }).fill('loves "blush", rush');
  await page.getByLabel("Style #").fill("BM2418");
  await page.getByLabel("Color").fill("Ivory");
  await page.getByRole("button", { name: "1-1-1 Test (3pc)" }).click();
  await page.getByLabel("# of Packs").fill("1");
  await page.getByLabel("Unit Show Price ($)").fill("32");
  await page.locator('input[type="file"][accept="image/*"]').setInputFiles("/tmp/berry-badge.jpg");
  await expect(page.getByRole("img", { name: "Badge or business card" })).toBeVisible();

  await page.getByRole("button", { name: "Export" }).click();
  const leadsDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Leads CSV" }).click();
  const leadsFile = await (await leadsDownload).createReadStream();
  const leadsBytes = await readStream(leadsFile);
  expect([leadsBytes[0], leadsBytes[1], leadsBytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
  const leadsText = Buffer.from(leadsBytes).toString("utf8");
  expect(leadsText).toContain("서울 부티크");
  expect(leadsText).toContain("김민아");
  expect(leadsText).toContain("BM2418");
  expect(leadsText).toContain('"loves ""blush"", rush"');

  const linesDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Order Lines CSV" }).click();
  const linesText = Buffer.from(await readStream(await (await linesDownload).createReadStream())).toString("utf8");
  expect(linesText.charCodeAt(0)).toBe(0xfeff);
  expect(linesText).toContain("1-1-1 Test (3pc)");
  expect(linesText).toContain("96.00");

  const backupDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON backup" }).click();
  const backupPath = await (await backupDownload).path();
  expect(backupPath).toBeTruthy();

  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Delete lead" }).click();
  await page.getByRole("button", { name: "Tap again to delete" }).click();
  await expect(page.getByText("서울 부티크")).toHaveCount(0);

  await page.getByRole("button", { name: "Export" }).click();
  await page.locator('input[type="file"][accept="application/json,.json"]').setInputFiles(backupPath!);
  await page.getByRole("button", { name: "Replace data" }).click();
  await expect(page.getByText("Backup restored")).toBeVisible();
  await expect(page.getByText("서울 부티크")).toBeVisible();
  await page.getByText("서울 부티크").click();
  await expect(page.getByRole("img", { name: "Badge or business card" })).toBeVisible();
});

test("fits a phone and an iPad", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/berry-mellow-booth/");
  await expect(page.locator(".detail-pane")).toBeHidden();
  expect(await overflows(page)).toBe(false);
  await page.getByRole("button", { name: /Show, LA Market/ }).click();
  await expect(page.getByRole("button", { name: /Dallas Jan 2027/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /MAGIC LV Feb 2027/ })).toBeVisible();
  await page.getByLabel("Add a show").fill("Atlanta Pop-up");
  await page.getByRole("button", { name: "Add show" }).click();
  await expect(page.getByRole("button", { name: /Atlanta Pop-up/ })).toBeVisible();
  expect(await overflows(page)).toBe(false);
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-phone.png", fullPage: true });

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator(".list-pane")).toBeVisible();
  await expect(page.locator(".detail-pane")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ready when the buyer is" })).toBeVisible();
  expect(await overflows(page)).toBe(false);
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-ipad.png" });

  await page.getByRole("button", { name: "New lead" }).click();
  await page.getByLabel("Boutique / Store Name").fill("The Edit");
  await page.screenshot({ path: "/opt/cursor/artifacts/berry-mellow-ipad-lead.png" });
  expect(await overflows(page)).toBe(false);
});

async function overflows(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

async function readStream(stream: NodeJS.ReadableStream): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return new Uint8Array(Buffer.concat(chunks));
}
