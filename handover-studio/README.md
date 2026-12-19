# Handover Studio

Desktop app (Electron) for designing, numbering and printing delivery handover slips for
**Al Sahil Al Momiez Trading Est**. Rebuilt from the four original Word forms.

## What it does
- **8 ready templates** – Makkah Dukan Shop 6 (3/page), Delivery Handover landscape (2/page, 15 rows),
  Delivery Slip (2/page), Factory → Warehouse (3/page) – each in a *Modern* and a *Classic* style.
- **Visual designer** – drag/resize/snap, layers, undo/redo, align, themes, tables with editable columns,
  text, fields, dates, logo, QR, barcode, serial badge, boxes, lines, watermark. Create unlimited new templates
  (blank, from a built-in, duplicate, import/export `.json`).
- **Serial numbers** – every template has its own sequence, e.g. `K2026/0001`: prefix + `{YYYY}`/`{YY}`/`{MM}`/`{DD}`
  tokens, digits, suffix, start, step, yearly/monthly restart. **Every slip gets its own number**, continuing page after page.
  Numbers are consumed only when the print / PDF really succeeds.
- **Unique ID per slip** – random ID with check character (`MK-7K3Q-M9PX-4`), printed as text, QR code and Code 128 barcode.
- **Logo + watermark** – your bird logo in the header and as a faded watermark (opacity, rotation, size, tiled).
- **History & Verify** – every batch is logged; reprint with the same numbers, void a batch, export CSV,
  look up any serial/UID (a wrong check character is flagged as mistyped/forged).
- English / Arabic (RTL) interface, backup & restore, data kept in the user profile folder.

## Run
```
npm install
npm start
```

## Build the Windows installer with GitHub
1. Create a GitHub repository and push this folder to `main`.
2. **Actions → Build Handover Studio** builds `Handover Studio Setup x.y.z.exe` (installer) and a portable `.exe`
   and attaches them to the run. Push a tag like `v1.0.0` to publish them as a GitHub Release.

Local build (on Windows): `npm run dist`.

## Tests
`npm test` launches the real app under Xvfb and checks numbering, PDF output, verify and the designer.

## Data
Stored as JSON in the app's user-data folder (Settings → *Open data folder*): `settings`, `templates`, `sequences`, `history`.
Use **Settings → Backup everything** regularly.
