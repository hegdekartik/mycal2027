# myCal 2027

A minimal, 100% browser-based 2027 photo collage calendar and digital memory keeper. Everything runs locally on your device—your photos are never uploaded to any server.

## Features

- **12+ Photos & Smart Collages**: Upload 12 or more photos at once (spread evenly across Jan–Dec or matched by EXIF capture month) or add multiple photos per month. Curated collage templates for 1–6 photos plus balanced mosaic grids for 7+.
- **Face-Aware Auto-Crop + Manual Editor**: Automatic framing around detected faces (native `FaceDetector` API → on-device MediaPipe BlazeFace → `smartcrop` fallback), plus an interactive drag/pan, zoom, and rotate crop editor.
- **Mobile-First Export**: Defaults to **Mobile 9:16** (`1440×2560`) for full-screen phone viewing, sharing, and wallpaper—also supports **Social 4:5**, **Portrait A4**, and **Landscape A4**.
- **Save Digital & Print Versions**: Export a multi-page **2027 PDF calendar** (with optional contact-sheet cover), **all 12 PNGs as a ZIP**, or **single-month PNGs**.
- **Paper Styles & Personal Details**: Four print-inspired themes (`Gallery White`, `Warm Linen`, `Midnight Ink`, `Soft Sage`), `Sunday`/`Monday` week start, optional ISO week numbers, memory captions, and highlighted personal dates.
- **Typography**: `Fraunces` bold display titles paired with `DM Sans` regular tabular numerals and light ink-tinted row lines.
- **Local Persistence**: Automatically saves photos, crops, captions, and settings in browser `IndexedDB`.

## Run Locally

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
