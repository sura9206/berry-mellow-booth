# Berry Mellow booth book

Offline booth book for Berry Mellow trade shows. Capture a buyer, style packs, and show prices on an iPhone or iPad, then export the day for follow-up.

Leads stay on the device (IndexedDB, with a localStorage fallback). The app shell is cached by a service worker after the first online open, including Add to Home Screen.

## Shows

- LA Market Jan 2027 (1/11–13)
- Dallas Jan 2027 (1/19–22)
- MAGIC LV Feb 2027 (2/16–18)

Add any other show from the show switcher.

## Use it on the floor

1. Open the app once while online. On GitHub Pages that address is `https://<username>.github.io/berry-mellow-booth/`. Locally, `npm run preview` serves it at `http://127.0.0.1:4173/berry-mellow-booth/`.
2. In Safari, Share → Add to Home Screen, then open Berry Mellow from the icon.
3. The header reads **Offline Ready**. After that, the book works with no trade-show Wi-Fi.
4. New lead → boutique, tier, style packs. Totals update as you tap.
5. **Copy summary** for a WhatsApp or email follow-up.
6. **Export** for a leads CSV, an order-lines CSV, or a JSON backup you can restore on another device.

CSVs include a UTF-8 BOM so Excel and Google Sheets open Korean and English text cleanly.

Show prices only. Nothing internal is on screen.

## Develop

```bash
npm install
npm test
npm run build
npm run preview
```

Preview and dev both use the `/berry-mellow-booth/` base path, the same path GitHub Pages uses for this repository. Pushes to `main` deploy `dist/` with `.github/workflows/deploy-pages.yml`.
