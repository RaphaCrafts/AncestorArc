# AncestorArc

AncestorArc is a local genealogy workspace. Place people on a family canvas, connect relatives and record evidence without an account or a network connection.

## Run locally

Open `index.html` in a modern browser, or use Node.js 22 or later and run `npm start`. The server listens on [127.0.0.1:3000](http://127.0.0.1:3000) and serves only the application files. There are no package downloads or build steps. Run `npm test` for the automated checks.

Use the same browser profile, address and port each time. Browsers keep separate storage for different origins and may restrict storage for files opened directly. When returning to data saved by the starter, use its original address. Starter relationship labels become notes because they identify no specific relatives.

## First steps

- Start with one name or import a tree. Select a person to edit details or add a parent, partner or child. To record siblings, add children to the same family.
- Select **Add biography** in a person's details to write their life story. Use **Edit biography** to revise it or clear the text and save to remove it. Research notes stay separate.
- Drag names to arrange them, drag open space to pan and scroll or pinch to zoom. Press **F** to fit the tree, **0** to reset or **.** to focus the selection. The question mark in the rail lists keyboard controls.
- The tree name opens rename, new tree and local tree options. The half-filled circle opens **Appearance**. Preview Jade, Cobalt or Violet in light or dark mode before applying. The default is Jade with the system mode. Jade pairs green accents with Bahnschrift for controls and Cambria for names and dates. The fonts use local fallbacks when the named faces are unavailable.
- Undo and redo cover the last 30 edits in the current session. Switching trees or reloading clears this history.

## Storage and exchange

Tree data and view settings are saved in browser local storage. Local storage can fill up or be cleared. Export a JSON backup regularly and whenever the workspace reports an unsuccessful save. Private flags control GEDCOM export. They do not encrypt files or restrict other people who can use the same browser profile.

**AncestorArc JSON** includes biographies, private records, IDs, layout, the viewport and any archived GEDCOM text. Opening a backup creates a separate local tree. Media references are text, so keep copies of the files separately.

**Biographies in GEDCOM** are individual notes with a custom `_BIO Y` marker. AncestorArc uses that marker to restore the biography on import. Other applications may show the text as an ordinary note. Clear **Include biographies as notes** to omit all biographies. The privacy filter applies even when biographies are enabled.

**GEDCOM** support is partial. The reader accepts UTF-8 files with a 5.5, 5.5.1 or 7.x header. It reads individual and family records, names, common events, dates, places and basic text references. It uses family records to establish links, keeps separate people with matching names and defaults imported people to private. Review counts and warnings before importing. A local copy of the original text is optional.

The 5.5.1 writer excludes private individuals and any family containing them unless you opt in. Review free text before sharing. Imported HUSB and WIFE roles are preserved. New partner links use the _PARTNER extension to avoid assigning sex or gender. Evidence assessments use _STATUS. Other software may skip these extensions. Media paths become notes, and the canvas layout and archived file are omitted. Use JSON to recover the full workspace.

The current version does not merge trees, edit family-level evidence, attach media binaries or sync across devices. Avoid editing the same tree in multiple tabs.

## Proposed photo support

Keep a portrait and gallery in the person inspector. Link one group photo to several people so a wedding picture can appear in multiple biographies without duplicating the original. Store the caption, date, place, source and visibility with the photo. Store original files locally in IndexedDB under stable IDs, with separate thumbnails for display.

- **Restore an entire tree.** Package the JSON backup and original images in a ZIP. Use relative paths such as `media/<id>.jpg`. Check for missing files before export and restore the gallery links when opening the archive on a different computer. Include private records only in a clearly identified full backup.
- **Share selected content.** Create a separate export, excluding private people and any photos linked to them by default. Preview captions and group shots before sending. Remove location metadata from shared copies while leaving originals untouched.
- **Exchange with genealogy software.** Initially pair a GEDCOM file with a media folder using relative references. A future GEDCOM 7 writer could package them as [FamilySearch GEDZIP](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#the-familysearch-gedzip-file-format) for compatible readers.

## Project files

- [REFERENCE.md](REFERENCE.md) describes the product and interface direction.
- `model.js` defines records, validates relationships and calculates initial placement and view transforms.
- `canvas.js` renders the SVG and handles pointer gestures.
- `formats.js` reads backups and handles GEDCOM exchange.
- `app.js` coordinates the inspector, dialogs, history and local storage.

## Product direction

The intended licence is AGPL-3.0-only. The hosted product can offer free, personal, family, and professional/archive plans based on storage, backups, collaboration, automated processing, exports, and support—not on locking basic genealogy data away.

See the original product recommendation in the project brief supplied with this repository. Before launch, have counsel review contributor terms, privacy, data retention, third-party dependencies, and the final licence notice.
