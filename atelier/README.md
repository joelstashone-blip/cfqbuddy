# Atelier: a fashion design studio for macOS

Atelier is a design app built for fashion. It works like the vector tools used in design school, but every feature is aimed at clothing:
garment flats, croquis figures, fabric fills, colourways and tech packs.

## What's inside

| Area | What you can do |
| --- | --- |
| **Drawing** | Pen (Bézier curves), brushes (pencil, ink, fineliner, marker, watercolour wash, fill blob), rectangle, ellipse, line, type |
| **Symmetry** | Press **M** to mirror everything you draw across the page centre. A pen path that starts and ends on the centre line joins into one symmetric garment shape |
| **Editing** | Select, scale, rotate, flip, align, distribute, group, lock and hide. **Direct selection (A)** edits individual points and curve handles |
| **Library** | Women's and men's croquis (as locked guide layers), plus flats for a T-shirt, button-up shirt, hoodie, blazer, sleeveless dress, A-line skirt, pencil skirt, tailored trousers and 5-pocket jeans |
| **Fabrics** | 26 adjustable weaves and prints (denim, tartan, gingham, houndstooth, herringbone, pinstripe, Breton, knit, rib, corduroy, quilted, argyle, leopard, camo, florals, paisley, sequins, leather and more). Change their colours, scale and angle, or make a fabric from a photo or scan |
| **Colour** | Collection swatches, seasonal palettes, a colour-harmony generator and a **colourway** tool that swaps one colour everywhere on a page |
| **Stitching** | Stroke styles for topstitch, dashed, long-dash and dotted lines |
| **Pages** | Multiple pages per collection, so you can duplicate a page to try a new colourway |
| **Images** | Drag in photos for mood boards, with brightness, contrast, saturation, greyscale and sepia adjustments |
| **Tech pack** | A one-sheet spec with the artwork, fabrics, colours, description, trims, construction notes and a points-of-measure size chart. Exports to PDF or PNG |
| **Export** | PNG (with optional transparency), JPG, SVG, and single-page or whole-collection PDF |
| **Safety** | Unlimited undo, autosave on the computer, and `.atelier` collection files |

## Run it on the MacBook

You need [Node.js](https://nodejs.org) (the LTS installer) once. Then, in Terminal:

```bash
cd path/to/cfqbuddy/atelier
npm install
npm start            # opens Atelier right away
```

### Build a real app to keep in Applications

```bash
npm run dist
```

This makes `dist/Atelier-1.0.0-arm64.dmg` (Apple Silicon) or `-x64` (Intel). Open the DMG and drag **Atelier** to Applications.
Use `npm run dist:universal` for one build that runs on both kinds of Mac.

The app is not signed with an Apple developer certificate. The first time you open it, **right-click → Open**,
or go to **System Settings → Privacy & Security → Open Anyway**. After that it opens normally.

### Or just open it in a browser

Open `index.html` in Safari or Chrome. Everything works there too, and files download to Downloads.

## Keyboard shortcuts

`V` select · `A` direct select · `P` pen · `B` brush · `R` rectangle · `E` ellipse · `L` line · `T` type ·
`K` fill bucket · `I` eyedropper · `H` hand · `Z` zoom · `M` symmetry · `X` switch fill/stroke ·
`[` `]` brush size · Space-drag to pan · ⌘Z / ⇧⌘Z undo/redo · ⌘D duplicate · ⌘G group · ⌘0 fit page ·
⌘S save · ⌘E export · ⇧⌘T tech pack. Press `?` in the app for the full list.

## Project layout

```
index.html          the studio
css/app.css         interface styles
js/util.js          matrices, paths, colour maths
js/fabrics.js       fabric & print library (SVG patterns)
js/templates.js     croquis and garment flats
js/storage.js       saving, opening, autosave, PDF writer
js/app.js           document model, rendering, tools
js/ui.js            menus, panels, dialogs, shortcuts
js/techpack.js      tech pack sheet
electron/           the macOS app shell (menus, native save dialogs)
build/              app icon
```
