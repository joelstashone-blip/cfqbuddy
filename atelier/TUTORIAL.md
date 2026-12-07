# Atelier tutorial

Atelier is your own fashion design studio. You sketch and build garment flats to real measurements, choose real fabrics and colours, draw your own designs, reshape, cut and distress them, see them draped in 3D, and send out tech packs.

This tutorial goes from installing Atelier to exporting finished work. Part 1 gets you started. Part 2 walks through designing, step by step. Part 3 explains every tool, panel, button and menu, so you can look anything up.

On a Mac, ⌘ is the Command key, ⇧ is Shift and ⌥ is Option.

## Contents

- Part 1: Getting started (install, the screen, your first garment, saving)
- Part 2: Designing, step by step (library garments, measurements, fabric, your own design, reshaping, cutting, distressing, buttons, material pieces, stitching, 3D with avatar, pattern pieces, fabric physics, pulling and pinning, tech packs, sewing patterns, export)
- Part 3: Reference (every tool, panel, button and menu, shortcuts, troubleshooting)

---

# Part 1: Getting started

## 1. Install Atelier on your Mac

You need macOS 12 Monterey or newer, on an Apple silicon or Intel Mac, and an internet connection the first time.

1. Unzip **Atelier-Mac-Installer.zip**. You get a folder called **Atelier Installer**.
2. Double-click **Install Atelier.command**.
3. The first time, macOS may say it can't open the file because it's from an unidentified developer. That's because the installer was made for you, not sold through the App Store. To open it:
   - Right-click (or Control-click) the file and choose **Open**, then click **Open** again.
   - On macOS 15 Sequoia or newer, if there's no Open button: click **Done**, open **System Settings › Privacy & Security**, scroll down, click **Open Anyway** next to the message about the installer, then open it again.
4. A Terminal window shows each step. The installer:
   - checks your Mac;
   - downloads the app engine (about 110 MB) and checks it's the official, untouched download;
   - builds Atelier and installs it in **Applications**.
5. When it says **Done**, Atelier opens by itself. Close the Terminal window.
6. To keep Atelier handy, drag it from Applications to the Dock.

**To update Atelier,** run a newer installer the same way. Your work and settings are kept.

**To uninstall,** double-click **Uninstall Atelier.command** (right-click › Open the first time). It removes the app, then asks whether to delete Atelier's settings and autosaved work too. Press Return to keep them. Your saved designs (.atelier files), exports and tech packs are never deleted.

**If double-clicking does nothing,** open Terminal (Applications › Utilities), type `bash` and a space, drag the installer into the window, and press Return.

## 2. A tour of the screen

| Area | Where | What it's for |
|---|---|---|
| **Menu bar** | Top of the screen | File, Edit, Object, Page, View, Help, plus a **Garment** menu in the Mac app. Every command is listed in Part 3. |
| **Top bar** | Top of the window | The collection's name in the middle. On the right: **3D view** (or **3D fitting**), **Tech pack** and **Export**. |
| **Options bar** | Under the top bar | Settings for the tool you're using, a hint about how to use it, and **Measurements**, **cm / in**, **Grid**, **Snap** and **Symmetry**. |
| **Toolbar** | Left edge | The drawing and editing tools. Hover over a tool to see its name and shortcut key. At the bottom are the fill and stroke colour squares. |
| **Canvas** | Middle | Your page, the sheet you design on. Scroll to move around; pinch or ⌘-scroll to zoom. |
| **Zoom buttons** | Bottom right of the canvas | **−** zooms out, **+** zooms in, the **%** shows the zoom (click it for actual size, 100%), and **Fit** fits the whole page in the window. |
| **Pages bar** | Under the canvas | One tab per page in the collection. **+** adds a page. |
| **Properties** | Right, top | Settings for whatever is selected, or for the page when nothing is. |
| **Bottom panel** | Right, bottom | Four tabs: **Layers**, **Swatches**, **Fabrics** and **Library**. |
| **Status bar** | Bottom | The tool, the page size, what's selected, and the zoom level (type a zoom % here). |

The first time you open Atelier, a **Welcome** window lists the basics. Reopen it any time with **Help › Quick start**.

## 3. Your first garment in two minutes

1. Open the **Library** tab (bottom right).
2. Choose **Women**, **Men** or **Unisex**, and a **Size** (XXS to 3XL).
3. Click a garment, say a T-shirt. It lands on the page, drawn to its real measurements, with the measurements labelled.
4. With it selected, go to **Properties › Material & colour**:
   - pick a material such as **Cotton jersey**;
   - click a colour;
   - optionally pick a **Print**;
   - press **Apply this material**.
5. Press **⇧⌘F** (or **View in 3D**) to see it draped in that fabric.
6. Press **⌘S** to save the collection as a file.

## 4. Collections, pages and saving

- **A collection** is one file holding any number of pages. Its name is in the middle of the top bar; click it to rename.
- **⌘S Save** writes a `.atelier` file. The first time, you choose where. **⇧⌘S Save As…** saves a copy under a new name.
- **⌘O Open…** opens a `.atelier` file. Double-clicking one in Finder opens it too.
- **⌘N New collection…** starts fresh. It asks first if you have unsaved changes.
- **Autosave:** Atelier also autosaves on your Mac and reopens your last work. Still, save files with ⌘S, so you have copies to back up or share.
- **Pages:**
  - **+** in the pages bar, or **Page › New page**, adds a page;
  - **Page › Duplicate page as colourway** copies a page so you can try other colours;
  - **Page › Delete page** removes the current page;
  - **⌥←** and **⌥→** move between pages.

---

# Part 2: Designing, step by step

## 5. Start from the Library

The **Library** tab has:

- **Women / Men / Unisex:** the fit block the garments are cut to.
- **Size:** XXS to 3XL. Garments are graded between sizes.
- **Search garments:** type to filter, for example "dress" or "denim".
- **+ Custom figure:** build a figure from body measurements (chapter 13).
- **3D viewer:** opens the 3D viewer (chapter 11).
- **+ Garment photo to scale:** bring in a photo of a garment and measure it (chapter 12).
- **Figures:** croquis to draw over, for women, men, non-binary and children. They arrive as faded, locked guide layers.
- **Garments by category:** tops, knitwear, activewear, outerwear, dresses, bottoms, skirts, one-pieces, and swim & underwear, more than 70 in all. Click one to add it.

New garments arrive at the page's scale, so everything on a page is drawn at the same real size.

Every garment arrives as a **front and back pair**: the front on the left and the back on the right, seen from behind. The back is worked out from the front:
- the neckline rises to a back neck;
- buttons, plackets, flies and front pockets are left off;
- back details are added, such as back pockets and a yoke on jeans, welt pockets on trousers, a yoke and box pleat on shirts, a collar band, and a centre back seam or zip.

The pair is one garment. Move, colour, measure or reshape the front and the back follows. In 3D, the back view becomes the back of the same garment, not a second one.

## 6. Change the measurements

Select a garment. In **Properties › Garment & measurements**:

- **Women / Men / Unisex** switches the fit block.
- **Size** regrades it, and **cm / in** switches units.
- **Measurements (points of measure):** chest width, body length, shoulder, neck, sleeve length and opening, waist, hips, hem, rise, inseam and more. Type a new value and press Return; the drawing redraws to match. Greyed-out measurements follow from the others.
- **Real size** shows how big the garment is in real life.
- **Live sizes while you drag:** when you drag a point with **Direct selection (A)**, pull with **Reshape (W)** or drag a corner to scale, a small label next to the pointer shows the real sizes as they change, such as "Hem width 53.6 cm +3.8". For a shape such as a pocket it shows its width × height in cm.
- **Show on canvas** turns the measurement labels on the page on or off (or use **Measurements** in the options bar, or **⇧M**).
- **Back view** shows or hides the back of the garment next to the front. Tick it on designs made before back views existed to give them one.
- **View in 3D** opens it in the 3D viewer.
- **Reset** goes back to the standard measurements for the size. It keeps reshaping, cuts and distressing.
- **Size chart** shows every measurement in every size, with your changes graded through.
- **Cut away / Remove cut-outs**, **Reshape / Clear reshaping**: see chapters 8 and 9.

## 7. Choose fabric and colour

**Quickest:** select a garment, then in **Properties › Material & colour**:

1. **Material** lists real fabrics by family, such as cotton jersey, denim, silk satin, wool suiting and leather.
2. Pick a **colour** from the swatches, or click the colour box for any colour.
3. **Print** is plain by default, or choose stripes, Breton, pinstripe, checks, polka dots and more.
4. Press **Apply this material**.

The card underneath shows the material's fibre, weight, stretch, drape, finish, care and typical uses. The material also decides how the garment drapes in 3D: jersey is soft and clingy, denim is stiff.

**Fabrics tab:** a library of ready fabrics (denim, tartan, gingham, houndstooth, camo, leopard and more).
- **+ New fabric** makes a fabric.
- **+ From material** makes one from a real material.
- **+ From photo/scan** turns a photo of a real fabric into a repeating fabric.
- To apply one, select shapes and click a fabric, or use the **Fill bucket (K)**.
- **Edit fabric** changes the name, weave or print, colours, scale and angle.

**Swatches tab:** your collection's colours.
- **Fill / Stroke** chooses which one a click changes.
- **Collection swatches** are your saved colours; **+ Add current** saves the selected colour.
- **Palettes** are seasonal sets; **Add all** saves a whole palette.
- **Colour harmony** suggests matching colours: analogous, complementary and more.
- **Colourway** lists every colour on the page. Click one to swap it everywhere at once. Duplicate the page first (**Page › Duplicate page as colourway**) to compare colourways side by side.

## 8. Draw your own garment

You can design a garment that isn't in the Library and still get real measurements, sizes, 3D and a tech pack.

1. Draw the **front outline** of the garment with the **Pen (P)**, the **Brush (B)** or any shape. Draw the whole front, both sides, as one closed outline.
   - **Tip:** turn on **Symmetry (M)** so both sides come out the same.
2. Draw any lines inside it that should come with it, such as pockets, seams, stitching or panels.
3. Select the outline and the lines inside it. Shift-click to add to the selection.
4. Choose **Make into garment…**. It's in the Properties panel, in the **Object** menu, or **Garment › Make Into Garment…** on the Mac.
5. In the window that opens:
   - **What is it?** Top with sleeves, sleeveless top, dress with sleeves, sleeveless dress, jacket or coat, skirt, trousers or shorts, or jumpsuit. Atelier makes a good first guess.
   - **Womenswear / Menswear / Unisex** and **Size.**
   - **Chest width** (or **Waist width** for skirts and trousers) is the real flat width. This sets the real size of your drawing. The line below shows the resulting length, and how many of the pattern's key points were found on your drawing.
   - **Name**, for example "Peplum top".
6. Click **Make garment**.

Atelier finds the neck, shoulders, sleeve ends, underarms, hem, waist or crotch on your drawing, and fits a real pattern exactly to your outline. From then on it behaves like any Library garment: measurements you can change, every size, the size chart, the tech pack and 3D. The panel says **Your own design**.

## 9. Reshape, cut away and distress

These three tools work on any garment, from the Library or your own. They're kept on the garment, so they:
- follow it through every size;
- survive measurement changes;
- show in 3D;
- can be undone with ⌘Z, or removed later.

### Reshape (W)

Drag anywhere on a garment to pull its shape:
- **outwards** to widen or flare;
- **inwards** to nip in a waist;
- **down** to lengthen;
- **along an edge** to move it.

Options bar:
- **Brush** size (or **[** and **]**): a small brush makes a local change, a big one a broad, smooth change.
- **Mirror both sides**, on by default, keeps the garment symmetrical. Turn it off for asymmetric designs.
- **Clear reshaping** goes back to the pattern's own shape and keeps the measurements.

### Cut away (C)

Draw around any part of a garment to remove it: a neckline, a keyhole, a cut-out at the waist, a crop, one shoulder, a slit or a high-low hem.
- **Mirror both sides** (options bar) repeats the cut on the other side.
- **For a precise cut,** draw the shape with the Pen, Ellipse or Rectangle, select the garment and the shape together, and choose **Cut shape out of garment** (Properties panel or Object menu).
- **Remove cut-outs** puts the whole garment back.

The cut area disappears from the flat and from the 3D garment, and the new edge hangs free. Measurements still describe the garment before cutting.

### Distress (D)

Paint wear onto **just the parts you choose**. Pick an effect in the options bar:

| Effect | How to use it | Looks like |
|---|---|---|
| **Fade** | Paint | Soft washed-out areas, like faded denim thighs |
| **Sand** | Paint | Grainy abrasion, for knees and seats |
| **Bleach** | Paint | Irregular bleach spots and splashes |
| **Grime** | Paint | Dirty, worn-in tint at hems, cuffs and seams |
| **Acid** | Paint | Marbled acid-wash veins, only where you paint |
| **Whiskers** | Click (drag for several) | The faded creases at the hips of worn jeans |
| **Rip** | Click (drag for several) | A dark tear with white threads across it |
| **Hole** | Click (drag for several) | A real hole through the cloth, with a frayed edge |
| **Fray** | Drag along an edge | Loose threads along a hem or raw edge |

- **Size** (or **[** and **]**) and **Strength** set how big and how strong the effect is.
- **Mirror** repeats it on the other side.
- **Whole-garment washes** are in **Properties › Wash & wear**: **Faded**, **Acid wash** and **Vintage grime** sliders. Leave them at zero if you only want effects on certain areas.
- **Remove distressing** takes all of it off, holes included.

## 10. Buttons, material pieces and stitches

### Buttons

Select a garment that has buttons (shirts, polos, blazers, trench coats, cardigans, jeans). In **Properties**, find the **Buttons** section:

- **Type:** 4-hole, 2-hole, shank, jeans tack, snap, fabric-covered or toggle.
- **Finish:** plastic, metal, mother of pearl, horn, wood or fabric-covered. The finish changes how the button looks.
- **Size (mm):** how big each button is across. Use **−** and **+**, or type a number.
- **How many:** the number of buttons down the front (or in each row, on a double-breasted coat). They're spaced evenly.
- **Colour** and **Thread:** the button's colour and the thread through its holes. The round swatches are quick colours: white, black, brown, gold, silver, cream, burgundy and navy.
- **Reset buttons** goes back to the pattern's own buttons.

Your buttons stay when you change the size or measurements, and the 3D view shows them.

### Material pieces: lace, leather, sheer inserts

You can add a piece of another material onto a garment, for example lace on the sleeve of a dress shirt, a leather yoke or a sheer mesh panel.

**Draw it on:**
1. Select the garment and choose **Add a piece…** in **Properties › Material pieces**, or press **F** for the **Material piece** tool.
2. In the options bar above the canvas, pick:
   - the **material** (lace, organza, leather, mesh and every other material);
   - the **colour**;
   - **On top** (sits over the cloth, like an appliqué) or **Set in** (replaces the cloth under it, like a lace insert: sheer materials let the skin show through);
   - **Front and back** to put it on both, for example all round a sleeve;
   - **Mirror** to repeat it on the other side, such as the other sleeve.
3. Draw around the area on the garment. The piece is clipped to the garment's edge.

**Or use a shape you drew:** draw any shape over the garment, select the shape and the garment, and choose **Add to garment as material** (in Properties or the **Object** menu). The shape keeps its fill, so give it a fabric first if you like.

Every piece is listed in **Properties › Material pieces**, where you can change its material, colour, On top / Set in, which side it's on (front, back or both) and Mirror, or **Remove** it. Pieces follow the garment through sizes, measurement and material changes, the back view and 3D.

### Stitching

**Change a garment's stitching.** Select the garment. In **Properties**, find the **Stitching** section:

- **All stitching** changes every stitch line on the garment at once: pick the stitch type from the menu (topstitch, twin needle, triple needle, chain stitch, coverstitch, zigzag, saddle stitch and more), and click the colour square for the thread colour.
- Below it, one row for each kind of stitching on the garment, such as **Hem stitch**, **Pocket stitch** or **Fly**, each with its own stitch type and thread colour. "×2" means a pair, left and right.
- The back view and the 3D view follow, and your choice stays when you change the size or measurements.


Any line can be a stitch. Select it, then pick a type in **Properties › Stroke**: solid, dashed, topstitch, twin needle, zigzag, overlock, cover stitch, blanket stitch and more. A preview and a short description appear under the menu. Set the **Width** for thicker or finer stitching.

## 11. The 3D viewer

Open it with **⇧⌘F**, **View in 3D** on a selected garment, or **3D view** in the top bar. Garments are cut from your flats into front and back pattern pieces, sewn together along their seams, and draped in their real fabric on an avatar built from body measurements. This is how professional 3D garment programs such as CLO 3D and Marvelous Designer work.

**Switching between 2D and 3D.** Press **⇧⌘F** again, or click **← 2D** at the top left of the 3D view, to go back to your flat drawing. Nothing is lost either way:

- Every change made in 3D is already in your design, and the flat on the page shows it.
- The 3D view waits in the background with the garments you were wearing, the camera angle and your brush settings. Switch back and it is exactly as you left it, straight away.
- If you changed a worn garment in 2D (its measurements, material, cut-outs, distressing), the 3D view drapes it again when you come back. With **Show previous shape** ticked, the old shape stays as a pink outline so you can compare.
- A garment you select in 2D before switching is put on in 3D for you.

### The workspace

The 3D viewer is laid out like CLO 3D, in three parts:

- the **3D Garment** window on the left, with the avatar wearing your garments;
- the **2D Pattern** window in the middle, with the garment's front and back pattern pieces;
- the **Object Browser** on the right, with five tabs: **Garment**, **Fabric**, **Avatar**, **Fit** and **Render**.

Change something in either window and the other one follows.

**Moving around in 3D:**
- drag the background to turn;
- scroll or pinch to zoom;
- use **Front**, **¾**, **Side** and **Back** at the bottom of the 3D window for the camera angles;
- use **−**, **+** and **Fit** to zoom (**Fit** frames the garments again);
- click a garment to pick it for editing.

**The 3D Garment toolbar:**
- **Simulate** (or press **Space**): the cloth keeps moving like real fabric while it's on, so you can pull it around and watch it fall. Press Space again to stop it and freeze the drape.
- **Turn:** the normal mode. Drag to turn the view.
- **Pull:** drag the garment and the cloth moves like real fabric, then settles again when you let go. Use it to lift a hem, push a sleeve up or arrange the folds. **Hold Shift as you let go** to pin the cloth where you dropped it.
- **Pin:** click the garment to put in a pin that holds the cloth there; click a pin to take it out. **Clear pins** takes them all out. Pins arrange the look for images and videos. They aren't saved with the design and are cleared when the garment drapes again.
- **Fit map**, **Avatar** (show or hide it) and **Seams** (show the seams on the 3D garment in the pattern's colours).
- **Pattern:** shows or hides the 2D Pattern window.

### The 2D Pattern window

- Each garment is cut as a **Front** and a **Back** piece. The back has a higher neckline.
- **Drag a pattern point to change the shape**, as you would in CLO 3D. The yellow squares are the key points (neck, shoulder, underarm, waist, hem…); the small white dots shape the curves between them. Front and back move together, and both sides stay the same. While you drag, a label shows what changes (for example *Chest width 54 cm (+6 cm)*). When you let go, the garment drapes again in 3D and the measurements in the Garment tab update. **Reset pattern points** in the Garment tab puts the points back.
- The **seams are numbered and coloured**. An edge on the front with the same number and colour as one on the back is sewn to it (1 shoulder, 2 top of sleeve, 3 underarm, 4 side seam, for example). The dashed **sewing lines** between the pieces join each pair of edges that are sewn together.
- **Hover a piece** to light it up on the 3D garment; click the garment in 3D to find its piece.
- Scroll to zoom and drag the background to move around.
- The pieces show the **stitching line** (dashed), the **cutting line** with seam allowance, **notches** (two on the back, as on paper patterns), the **grainline** and the **centre line**.
- **Seam lengths** at the bottom gives each seam's length on the front and the back, with a ✓ when they match.

The toolbar above it: **Edit points** (show or hide the draggable points), **Sewing lines**, **Fit to window** and **Print** (chapter 14).

### The Object Browser

**Garment tab**
- **Wear:** tick the garments to put on. Several layer in dressing order, for example a shirt under a jacket.
- **Property editor:** the picked garment (choose from the list if several are worn):
  - **Women / Men / Unisex** and **Size**;
  - each measurement, with **−** and **+**;
  - **Reset pattern points**, if you've dragged any;
  - **Distress brush:** paint any effect onto the garment, including its **back**. Pick the effect, size, strength and Mirror. **Faded**, **Acid wash** and **Vintage grime** are the whole-garment washes. **Remove distressing** clears them;
  - **Reshape brush:** drag on the garment to pull its shape, with a live preview. **Mirror both sides** and **Clear reshaping** work as in chapter 9. **Remove cut-outs** appears if the garment has cuts;
  - **Undo**, **Redo** (⌘Z, ⇧⌘Z) and **Reset**.

  Every change updates your design on the page too.
- **Pink handles** on the 3D garment: drag the **hem** for length (or inseam), the **cuff** for sleeve length, and the **side** for width.

**Fabric tab:** the garment's material and colour, and its **Physical property**, which sets how the cloth behaves:

- **Stretch:** how much it gives when pulled (woven cotton barely stretches, jersey and rib a lot).
- **Stiffness:** how much it resists folding (chiffon falls in soft folds, denim and leather stand away from the body).
- **Weight** in g/m²: heavier fabric hangs straighter.
- **Thickness** in mm: thick fabric sits further from the body and from the layers under it.

Pick a ready-made fabric from the list (chiffon, silk, jersey, rib, poplin, linen, crepe, denim, canvas, wool coating, leather, neoprene, puffer) or move the sliders. The garment drapes again as you change them. Your settings are saved with the design. **Use the material's own** goes back to the physics of the chosen material.

**Avatar tab**
- **Avatar:** **Mannequin** (a smooth dress form), **Skin tone** (uses the skin colour of your custom figure) or **Hidden** to see the garments on their own.
- **Pose:** **Down**, **Relaxed**, **A-pose** (arms out at an angle, the usual fitting pose in 3D programs) or **Out**. The garments drape again on the new pose.
- **Size:** the avatar's figure (woman, man, non-binary, child) and size, plus **Body measurements** to enter exact ones.

**Fit tab**
- The ease at chest, waist and hips for each garment, from too tight to loose.
- **Show fit map** colours the cloth. **Strain** shows loose (blue) to tight (red). **Contact points** shows where the garment rests on the body (red), nearly touches (orange) or hangs free (light blue).
- **Show previous shape** shows the shape before your last change as a pink outline.

**Render tab**
- **Turntable** spins the view, and **Show seams** shows the seams on the garment.
- **Render image** saves the 3D view as a PNG; **Add image to page** puts it on your page.
- **Turntable video** records the garments turning all the way round (6 seconds) and saves it as an MP4 video, ready to share.
- **Print pattern…** prints the sewing pattern (chapter 14); **Drape again** re-runs the drape.

## 12. Garment photos to scale

1. **File › Import garment photo (to scale)…**, or **Library › + Garment photo to scale**. Choose a photo taken next to a ruler or tape measure.
2. Select the photo and press **Set scale with ruler…**. Draw along the ruler in the photo, then type how long that line is. Leave **Resize the photo to this page's scale** on, so it lines up with Library garments.
3. Measure anything on it with the **Measuring tape (U)**.
4. **Trace over it** locks the photo as a faded layer and switches to the Pen, so you can redraw the garment as an editable flat, then **Make into garment** (chapter 8).
5. **Add scale bar** puts a ruler on the page, so printed sheets show real size.

## 13. Figures and croquis

- The **Library** figures are ready-made croquis to draw over.
- **File › Custom figure from measurements…** (or **Library › + Custom figure**) builds one from:
  - height, bust, under-bust, waist, hips, shoulder width, neck, inside leg, upper arm and thigh;
  - a starting preset and size;
  - bust shape and arm angle;
  - skin tone, and hairstyle and colour.

  **Fashion proportions** draws the longer-legged illustration pose. **Add figure to page** places it to scale as a locked guide layer. Unlock it in **Layers**.

## 14. Tech packs

Press **⇧⌘T** or **Tech pack** in the top bar.
- Fill in style name, designer, season, date, category, description, fabrics, colours, trims & details, and construction notes.
- **Fill from garment** copies in the selected garment's details and its **points of measure** table.
- **+ Add measurement** adds a row.
- **Download PNG** or **Download PDF** saves the sheet; **Done** closes it.

### Sewing patterns: print and sew the real garment

Select a garment and click **Sewing pattern** in **Properties › Garment & measurements** (or **File › Sewing pattern…**, or **Print pattern…** in the 3D view). The window shows the pattern pieces and the seam list.

- **Paper:** A4 or US Letter.
- **Add seam allowance:** 1 cm on seams and 2.5 cm on hems, outside the stitching line. Untick for the bare stitching line.
- **Half pieces, cut on the fold:** pieces that are the same on both sides are drawn as a half, to lay on the fold of the fabric. Shirts and jackets get a centre-front opening (cut 2), and trousers a centre seam (cut 2).
- **Print at home (PDF):** the pattern split over pages. The first page has instructions, a **5 cm test square** and a map of how the pages fit together. Each page has a frame and its grid letter and number (A1, A2, B1…) and names the pages on each side.
  1. Print at **100% / Actual size**, never "Fit to page".
  2. Measure the test square: it must be exactly 5 cm.
  3. Trim the pages along their frames and tape them together.
  4. Cut along the solid line; sew along the dashed line, matching the coloured, numbered seams and the notches.
- **Full-size SVG:** one sheet at real size, for a print shop or a plotter.

## 15. Export

Press **⌘E** or **Export**. Choose:
- **PNG**, **JPG**, **PDF** or **SVG** (editable vectors for other apps);
- **Resolution**, 1× to 4× (2× is sharp on Retina, 3× is print quality);
- **Pages**: this page or the whole collection (PDF puts each page on its own sheet, good for a lookbook or portfolio);
- **Transparent background** (PNG);
- **Include measurements on garments**.

Then press **Export**.

---

# Part 3: Reference

## 16. Every tool

| Tool | Key | What it does | Options bar |
|---|---|---|---|
| **Selection** | V | Click to select, Shift-click to add, drag to box-select. Drag to move; ⌥-drag duplicates. Drag a corner to scale (Shift keeps proportions); the round handle rotates. | — |
| **Direct selection** | A | Edit points and curve handles. Double-click a point to switch between smooth and corner; double-click the outline to add a point; ⌥-click a point to delete it. | — |
| **Reshape** | W | Drag on a garment to pull its shape (chapter 9). | Brush size, Mirror both sides, Clear reshaping |
| **Cut away** | C | Draw around part of a garment to remove it (chapter 9). | Mirror both sides, Remove cut-outs |
| **Material piece** | F | Draw around part of a garment to add a piece of lace, leather or any material there (chapter 10). | Material, Colour, On top / Set in, Front and back, Mirror |
| **Distress** | D | Paint fades, sanding, bleach, grime and acid; stamp whiskers, rips and holes; fray edges (chapter 9). | Effect, Size, Strength, Mirror |
| **Pen** | P | Click for corners, drag for curves. Click the first point to close; Return finishes; Esc cancels. | Stroke width and line type |
| **Brush** | B | Draw freehand. | Brush presets, Size, Smooth, Opacity, Fill closed shapes |
| **Rectangle** | R | Drag to draw. Shift makes a square, ⌥ draws from the centre, a click makes 120×120. | Stroke width and type |
| **Ellipse** | E | Drag to draw. Shift makes a circle; ⌥ draws from the centre. | Stroke width and type |
| **Line** | L | Drag to draw. Shift snaps to 45°. | Stroke width and type |
| **Type** | T | Click to type; click existing text to edit; Esc finishes. | Font, size, weight |
| **Fill bucket** | K | Click a shape to fill it with the current colour or fabric. | — |
| **Eyedropper** | I | Click a shape to copy its fill and stroke. With something selected, the selection takes the style. | — |
| **Measuring tape** | U | Drag to measure in real cm or inches; Shift snaps to 45°. | — |
| **Hand** | H | Drag to move around the page. Holding Space does the same with any tool. | — |
| **Zoom** | Z | Click to zoom in; ⌥-click to zoom out. | — |

**Options bar, always there:**
- **Measurements** (⇧M) shows the measurement labels on garments;
- **cm / in** switches units;
- **Grid** (⌘');
- **Snap** to grid;
- **Symmetry** (M) mirrors drawing across the page centre.

**Colour squares** (bottom of the toolbar): the front square is the fill, the back one the stroke. **X** swaps which one you're editing.

## 17. The Properties panel

**With nothing selected (the page):**
- **Page:** name, size preset (Letter, A4, A3, tabloid, landscape…), width and height, and background colour.
- **Measurements:**
  - units;
  - **Page scale**: how many pixels make 1 cm. The first garment or figure you add sets it;
  - **Show measurements on garments**.
- **New shapes use:** the fill and stroke that new shapes get.

**With something selected:**
- **Name** and type.
- **Transform:**
  - **X, Y, W, H** for position and size;
  - **Rotate**;
  - **flip horizontal / flip vertical**, **rotate 90°**;
  - the **align** buttons (left, centre, right, top, middle, bottom, distribute). One object aligns to the page; several align to each other.
- **Garment & measurements:** for garments (chapter 6).
- **Buttons:** for garments with buttons: type, finish, size, how many, colour and thread (chapter 10).
- **Material pieces:** lace, leather or other pieces added onto the garment (chapter 10).
- **Stitching:** for garments: the stitch type and thread colour of every kind of stitching (chapter 10).
- **Wash & wear:** for garments (chapter 9).
- **Make into garment…:** when a drawn outline is selected (chapter 8).
- **Cut shape out of garment:** when a garment and shapes are selected together.
- **Material & colour:** chapter 7.
- **Fill:** **None**, **Colour**, **Fabric** or **Gradient**.
- **Stroke:** **On**, colour, **Width**, and the line or stitch type (chapter 10).
- **Corners:** the corner radius, for rectangles.
- **Image adjustments:** brightness, contrast, saturation and more, plus scale tools, for photos.
- **Appearance:** **Opacity**, **Blend** mode, **Drop shadow**, **Blur**.
- **Buttons:** **Duplicate**, **Group / Ungroup**, **To front**, **To back**, **Delete**.

## 18. The bottom panel

- **Layers:**
  - every object on the page, top to bottom;
  - the buttons at the top **group**, move **up** or **down**, and **delete**;
  - the **eye** hides or shows; the **lock** stops something being clicked;
  - **▸** opens a group to see its pieces.
- **Swatches**, **Fabrics** and **Library**: see chapters 5 and 7.

## 19. Menus

| Menu | Commands |
|---|---|
| **File** | New collection ⌘N · Open ⌘O · Save ⌘S · Save as ⇧⌘S · Place image ⇧⌘P · Import garment photo (to scale) · Add ruler scale bar · Custom figure from measurements · switch 2D / 3D ⇧⌘F · Export ⌘E · Tech pack ⇧⌘T |
| **Edit** | Undo ⌘Z · Redo ⇧⌘Z · Cut ⌘X · Copy ⌘C · Paste ⌘V · Duplicate ⌘D · Delete ⌫ · Select all ⌘A · Deselect ⇧⌘A |
| **Object** | Group ⌘G · Ungroup ⇧⌘G · Bring to front ⇧⌘] · Bring forward ⌘] · Send backward ⌘[ · Send to back ⇧⌘[ · Flip horizontal ⇧H · Flip vertical ⇧V · Rotate 90° · Convert to editable path · Make into garment · Cut shape out of garment · Lock ⌘2 · Unlock all ⌥⌘2 · Hide ⌘3 · Show all ⌥⌘3 |
| **Page** | New page · Duplicate page as colourway · Delete page · Previous page ⌥← · Next page ⌥→ |
| **View** | Zoom in ⌘+ · Zoom out ⌘− · Fit page ⌘0 · Actual size ⌘1 · Show grid ⌘' · Snap to grid ⇧⌘' · Symmetry drawing M · Measurements ⇧M |
| **Garment** (Mac app) | Make into garment · Cut shape out of garment · Reshape tool · Cut away tool · Distress tool · Clear reshaping · Remove cut-outs · Remove distressing |
| **Help** | Atelier tutorial · Keyboard shortcuts ? · Quick start |

**Right-click** on the canvas for a quick menu: copy, duplicate, group, ungroup, bring to front, send to back, flip, lock, delete.

## 20. Keyboard shortcuts

| Keys | Action |
|---|---|
| V · A · W · C · D · F | Selection · Direct selection · Reshape · Cut away · Distress · Material piece |
| P · B · R · E · L · T | Pen · Brush · Rectangle · Ellipse · Line · Type |
| K · I · U · H · Z | Fill bucket · Eyedropper · Measuring tape · Hand · Zoom |
| [ and ] | Smaller and bigger brush (Brush, Reshape, Distress) |
| M · ⇧M · X | Symmetry · Measurements on garments · Swap fill and stroke |
| Arrow keys | Nudge by 1 (Shift: by 10) |
| Space-drag | Move around the page |
| ⌘Z · ⇧⌘Z | Undo · Redo |
| ⌘C · ⌘X · ⌘V · ⌘D · ⌫ | Copy · Cut · Paste · Duplicate · Delete |
| ⌘G · ⇧⌘G | Group · Ungroup |
| ⌘] · ⌘[ (add ⇧) | Forward · Backward (to front · to back) |
| ⌘+ · ⌘− · ⌘0 · ⌘1 | Zoom in · Zoom out · Fit page · Actual size |
| ⌘S · ⇧⌘S · ⌘O · ⌘N | Save · Save as · Open · New |
| ⌘E · ⇧⌘T · ⇧⌘F | Export · Tech pack · switch between 2D and 3D |
| Space (in 3D) | Simulation on and off |
| ? | Shortcut list |

## 21. Tips and troubleshooting

- **Measurements disappeared from a garment:** its outline was edited point by point with Direct selection. Press **Reset** to rebuild it. For shape changes that keep measurements, use **Reshape (W)** instead.
- **Make into garment found only a few points:** draw the outline as one closed shape covering both sides, with clear corners at the sleeve ends, underarms and hem. Then check **What is it?**
- **A cut or effect went wrong:** ⌘Z undoes the last one. **Remove cut-outs**, **Clear reshaping** and **Remove distressing** remove them all.
- **3D looks odd after big changes:** press **Drape again**.
- **The 3D viewer is slow:** wear fewer garments at once, and turn off Turntable.
- **Keep your work safe:** Atelier autosaves, but save `.atelier` files with ⌘S and back them up.
- **Printing at real size:** add a scale bar (**File › Add ruler scale bar**) and export a PDF at 3×.
