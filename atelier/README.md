# Atelier: a fashion design studio for macOS

Atelier is a design app built for fashion. It works like the vector tools used in design school, but every feature is aimed at clothing:
garment flats, croquis figures, fabric fills, colourways and tech packs.

## What's inside

| Area | What you can do |
| --- | --- |
| **Drawing** | Pen (Bézier curves), brushes (pencil, ink, fineliner, marker, watercolour wash, fill blob), rectangle, ellipse, line, type |
| **Symmetry** | Press **M** to mirror everything you draw across the page centre. A pen path that starts and ends on the centre line joins into one symmetric garment shape |
| **Editing** | Select, scale, rotate, flip, align, distribute, group, lock and hide. **Direct selection (A)** edits individual points and curve handles |
| **Library** | 79 templates in Womenswear, Menswear and Unisex fits, sizes XXS–3XL. Croquis for women, men, non-binary and child figures arrive to scale as locked guide layers. Garments cover tops, knitwear, outerwear, dresses, trousers and jeans, shorts, skirts, jumpsuits and overalls, activewear, swimwear and underwear. Every flat is drawn in real centimetres |
| **Measurements** | Select a garment to see and edit its points of measure (chest, length, shoulder, sleeve, waist, hip, inseam, rise and more) in cm or inches. Change a number and the flat redraws to match, or switch the fit or size. Dimension lines can show on the canvas (⇧M) and in exports. The Ruler (U) measures anything in real units. A graded size chart covers XXS–3XL |
| **Materials & colour** | 30 real materials, each with its fibre, weight, stretch, drape, finish and care: cotton poplin, twill, denim, linen, canvas, wool, tweed, flannel, silk satin, chiffon, organza, jersey, rib, fleece, velvet, corduroy, ripstop, puffer, leather, suede, lace, sequin and more. Pick a material, a colour and an optional print in Properties and the garment's fabric pieces fill with it |
| **Stitching** | 21 stitch and line types, drawn as real stitch geometry: single, twin and triple-needle topstitch, coverstitch, zigzag, satin/bartack, overlock, flatlock, chain, blind hem, saddle, running/sashiko, backstitch, cross, blanket, herringbone and feather, plus dashed, dotted and fold lines. Pick one from the Stroke menu for any line or shape |
| **Garment photos to scale** | File › Import garment photo: place a photo taken next to a ruler or tape measure, drag along a known length, and the photo gets its true size. The Ruler then measures it in cm or inches. It can be resized to line up with Library garments, locked as a faded layer to trace over, and paired with a printable ruler scale bar |
| **Custom figure** | File › Custom figure from measurements: enter height, bust, waist, hips, shoulders, inseam and more (or start from a woman, man, non-binary or child preset in any size). Choose a skin tone and hairstyle, or a plain mannequin, and a to-scale figure is drawn on the page to design over. A fashion-stretch option draws the longer-legged illustration pose instead |
| **3D fitting room** | File › 3D fitting room (⇧⌘F), or **Try on in 3D** on a selected garment. Garments are cut from their flats and sewn onto a 3D body: a human with your measurements, skin and hair, a mannequin, or a dress form. The fabric drapes according to the chosen material's weight, stiffness and stretch, and several garments layer in dressing order. Turn the figure with the mouse or set it spinning, see a fit map of tight and loose areas, read ease figures (chest, waist, hips) for each garment, and add a snapshot to the page. **Bodies:** the human is one smooth, anatomically shaped figure (bust or chest, shoulder blades, seat, calves, hands with fingers, a sculpted face and hair). The mannequin comes in gloss white, ivory, flesh, silver or black, with an abstract egg head or a sculpted face, an optional wig, and a glass base with a calf rod. The dress form is linen with piped seams and waist tape: women's forms have thigh-length legs on a round base, men's are hip length on a castor stand. **Edit on the figure:** click a garment to pick it, then drag its pink handles (hem for length, cuff for sleeve length, side for width), or change any measurement, fit, size, material or colour in the Edit garment panel. Every change goes straight back to the original design (the flat on the page redraws to match), and ⌘Z undoes it |
| **Fabrics** | Textures for every material, plus adjustable weaves and prints (denim, tartan, gingham, houndstooth, herringbone, pinstripe, Breton, knit, rib, corduroy, quilted, argyle, leopard, camo, florals, paisley, sequins, leather and more). Change their colours, scale and angle, or make a fabric from a photo or scan |
| **Colour** | Collection swatches, seasonal palettes, a colour-harmony generator and a **colourway** tool that swaps one colour everywhere on a page |
| **Pages** | Multiple pages per collection, so you can duplicate a page to try a new colourway |
| **Images** | Drag in photos for mood boards, with brightness, contrast, saturation, greyscale and sepia adjustments |
| **Tech pack** | A one-sheet spec with the artwork, fabrics, colours, description, trims, construction notes and a points-of-measure size chart, which can be filled automatically from a garment with fibre and care details. Exports to PDF or PNG |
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
⌘S save · ⌘E export · ⇧⌘T tech pack · ⇧⌘F 3D fitting room. Press `?` in the app for the full list.

## Project layout

```
index.html          the studio
css/app.css         interface styles
js/util.js          matrices, paths, colour maths
js/stitches.js      stitch types drawn along lines (zigzag, overlock, twin needle…)
js/fabrics.js       fabric & print library (SVG patterns)
js/templates.js     croquis and garment flats
js/storage.js       saving, opening, autosave, PDF writer
js/app.js           document model, rendering, tools
js/ui.js            menus, panels, dialogs, shortcuts
js/techpack.js      tech pack sheet
js/body.js          body model from measurements (3D shape and 2D figure)
js/fitting.js       3D fitting room: cloth simulation and rendering
vendor/three.min.js three.js 3D library (MIT licence)
electron/           the macOS app shell (menus, native save dialogs)
build/              app icon
```
