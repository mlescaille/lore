# Lore

**A 100% local, zero-backend browser app that reads your screenshot roll on-device with OCR and local vision models, filters out sensitive content first, and builds a short portrait of what you actually keep.**

- **Live App (no setup):** https://www.mlescaille.com/lore/
- **Write-up:** https://www.mlescaille.com/writing/lore-screenshots-as-your-bio/

![Lore running in the browser showing the Step 3 sample portrait](docs/screenshot.png)

---

## Try It in Two Minutes

1. Open https://www.mlescaille.com/lore/ in your browser.
2. Click **Load sample** to run the real theme, chapter, guess-scoring, and portrait pipeline on the bundled fictional roll (Jules Navarro) in under a second with zero model downloads.
3. Enter three themes you think show up most (or skip) and read your portrait, timeline, and share card.
4. To try your own screenshots, drop them into Step 1. Everything runs locally inside your browser tab; no screenshot bytes, OCR text, or guesses are ever uploaded.

---

## Privacy Model & Local Pipeline

Nothing is uploaded to a server. There is no backend and no account.

What downloads once (only when you analyze your own screenshots, cached in the browser afterward):
- **OCR language data:** `tesseract.js` English trained data from jsDelivr.
- **Vision model (`Xenova/mobileclip_s0`, ~90 MB):** Quantized text tower (`q8`, ~43 MB) + full-precision vision tower (`fp32`, ~46 MB) running via `onnxruntime-web` inside a dedicated Web Worker (WebGPU when available, WASM fallback). Names photos that contain little or no text. The sample roll never downloads it.
- **Guess-scoring embeddings (`onnx-community/all-MiniLM-L6-v2-ONNX`, `q8`):** Used only to score your three guesses against discovered theme names. Falls back to lexical word overlap if unavailable or offline.

How records move through the pipeline:
1. Files are read locally and deduplicated by content hash.
2. Timestamps resolve in order: EXIF date -> iOS/macOS/Android filename pattern -> file `lastModified` (marked low confidence).
3. **Exclusion runs before themes, chapters, vision classification, or display.** Card, account, routing, and IBAN-like numbers, a built-in medical word list, and any custom terms under *"Leave words out"* drop the entire record before downstream steps see it. Only aggregate exclusion counts remain.
4. Low-confidence OCR noise and stray tokens are stripped before theme naming; themes map to clean human labels.
5. Share posts and share card PNGs contain only theme labels, counts, dates, and the one-line epithet, never screenshot text or images.
6. Local persistence (*"Keep this reading on this device"*) is opt-in (IndexedDB, never image files), and **Forget** wipes IndexedDB, clears memory, and revokes object URLs.

---

## Design Tradeoffs & What I Would Change at Scale

- **100% in-browser execution over server-side vision APIs:** A server API would skip the one-time ~90 MB model download and run faster on older phones, yet would require users to upload deeply personal screenshots (banking apps, messages, medical notes). Running OCR and `mobileclip_s0` locally inside a Web Worker makes privacy architectural rather than a policy promise.
- **Split quantization (`q8` text tower + `fp32` vision tower) with graceful degradation:** Quantizing the vision tower degraded accuracy on ordinary photos, so keeping vision in `fp32` while quantizing text kept total weight under ~91 MB without mislabeling diagrams and photos. If the worker crashes, WebGPU fails, or a user is offline, Lore falls back automatically to cleaned OCR text and lexical scoring.
- **Exclusion-first pipeline with explicit seams:** Dropping sensitive shots *before* embeddings or vision classification guarantees private data never enters downstream state. Future capabilities (paged biography book in `src/seams/book.ts`, `drive.file` export in `src/seams/drive.ts`, and opt-in BYOK labeling in `src/seams/labeling.ts`) sit behind typed seams that only accept post-exclusion records.
- **What I would change at scale:** For 1,000+ screenshot rolls or tight mobile Safari memory limits, I would stream decoding and OCR through a bounded worker pool with resumable IndexedDB checkpoints, replace `heic2any` with native browser HEIC/ImageDecoder paths where supported, and upgrade the vision encoder as smaller WebGPU-native models ship.

---

## Run Locally & Test

```bash
npm install
npm run dev      # http://127.0.0.1:4317/lore/
```

```bash
npm test         # 76 tests: exclusion, timestamps, chaptering, scoring, vision, share cards, edge cases
npm run build    # tsc + static production bundle in dist/
npm run preview  # serve dist/ locally
```

### Replace the Sample Set
1. Edit `src/sample/manifest.ts` (each entry sets date, template, and readable lines; `themeHint` is used only for rendering and test checks, never by the pipeline).
2. Run `npm run sample:render` to regenerate `public/sample/<id>.png`, then run `npm test`.

### Deploy Under `/lore`
`vite.config.ts` sets `base: '/lore/'`, so `npm run build` outputs a static `dist/` ready to host at `/lore/` (for example, copied into an Astro site's `public/lore/`). `SHARE_URL` (`https://mlescaille.com/lore`) and `ESSAY_URL` (`https://www.mlescaille.com/writing/lore-screenshots-as-your-bio/`) live in `src/config.ts`.
