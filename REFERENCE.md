# AncestorArc — product and interface reference

## Product sentence

AncestorArc is a quiet, open-source genealogy workspace where family history is explored as a living spatial map rather than a spreadsheet or a dashboard.

The primary surface is an infinite family canvas: people, unions, places, sources, and stories are arranged as a readable lineage. The product should feel archival, deliberate, and owned by the researcher.

## Build target

Build a desktop-first web application with a future hosted version. The first build should be useful locally and should not depend on an account, network connection, or proprietary cloud service for core genealogy work.

The hosted version can later add synchronisation, collaboration, backups, media storage, OCR, advanced matching, and publishing. These services must remain additive. A user should always be able to export their family data in durable formats.

## Primary interaction: infinite family canvas

The canvas is the product, not a decorative background.

- Pan freely in every direction.
- Zoom continuously from a full-family overview to a single-person detail view.
- Keep the canvas usable with mouse, trackpad, keyboard, and touch-capable laptops.
- Use a stable world coordinate system so nodes do not jump while zooming.
- Zoom toward the pointer when possible; do not always zoom toward the canvas centre.
- Support fit-to-tree, reset view, and focus-on-selected-person.
- Preserve the current view between sessions.
- Make large negative space useful: it should provide orientation and room for future branches.
- Keep the tree readable at multiple scales. At overview scale show names and lineage shape; at detail scale reveal dates, notes, sources, media, and confidence.
- Avoid forced auto-layout after every edit. Researchers must be able to place and adjust their own view.

### Lineage language

Use a small, consistent visual vocabulary:

- Person: a quiet typographic node with name, lifespan or date evidence, and a privacy indicator when relevant.
- Couple or union: a subtle shared anchor between partners.
- Parent-child relationship: a thin, legible connector with deliberate routing.
- Sibling group: a shared horizontal rhythm, not a collection of unrelated cards.
- Place: a location marker or attached context node, used only when it adds evidence or orientation.
- Source: a linked evidence node or side-panel reference, never a fake confidence badge.
- Story: a text fragment attached to a person, place, or event.

Do not make every entity a colourful card. The family relationship is the visual hierarchy.

## Visual direction

### Mood

Sparse editorial genealogy. Think archival paper, pencil marks, museum catalogue, and a well-made research tool—not a SaaS dashboard, social network, or futuristic control room.

The interface should be calm enough for long research sessions and precise enough to support evidence work.

### Palette

Use a restrained palette with semantic roles:

- Warm paper background: the unbounded canvas surface.
- Deep graphite: primary text, connectors, and structural rules.
- Soft ash: secondary labels and inactive controls.
- Rust or vermilion: the single active accent for selection, focus, and meaningful action.
- Moss or blue-black: optional evidence/privacy state, used sparingly.

Avoid gradients, glowing borders, glassmorphism, decorative blobs, neon node colours, and generic dark-mode sci-fi treatment. Colour should tell the researcher something.

### Typography

Use two clear roles:

- Editorial serif for names, section titles, dates, and important narrative text. Prefer a sturdy, readable face with character; do not use oversized display text as decoration.
- Neutral sans or monospaced face for controls, metadata, coordinates, import status, and technical details.

Keep type sizes modest. The canvas should feel spacious because of placement and proportion, not because headings are enormous. Avoid all-caps labels except for compact technical metadata.

### Shape and material

- Prefer hairline rules, text, and open space over nested cards.
- Use corners only when they clarify a boundary or interactive target.
- Use shadows only for floating menus or a selected inspector; the canvas itself should remain flat.
- Use a visible selection state: one accent rule, underline, or anchor is enough.
- Icons should be simple line symbols or familiar text controls. Do not populate the interface with generic icon tiles.

## Interface structure

Keep the chrome quiet and stable:

- A narrow top bar for tree name, save state, import/export, and account/local status.
- A slim left rail for select, pan, add person, add relationship, and fit view.
- The central infinite canvas.
- A contextual inspector on the right that appears for the selected person, relationship, place, source, or story.
- A small minimap or orientation marker only when the tree becomes large enough to need one.

The inspector should be contextual, not permanently loud. It should support editing without taking the researcher away from the spatial relationship they are studying.

## Core flows

### Start

The empty state should ask one useful question: “Where should we begin?” Offer:

- Import a GEDCOM file.
- Start with one person.
- Open a local tree.

Do not use marketing claims, fake activity, decorative metrics, testimonials, or invented sample research.

### Add and edit

Adding a person should require only a name to begin. Dates, places, relationships, sources, notes, media, and identifiers can be added progressively.

Every field should distinguish between:

- Known fact.
- Approximate or inferred information.
- Research note.
- Conflicting evidence.
- Unknown or intentionally blank.

Living people are private by default. Privacy should be visible in the inspector and export logic, but should not become a loud badge on every node.

### Inspect evidence

Selecting a person should reveal:

- Names and alternate names.
- Birth, marriage, death, and other events.
- Places.
- Relationships.
- Sources and citations.
- Notes and stories.
- Attached media.
- Change history or last-edited information when collaboration exists.

The interface must not imply certainty where the data has none.

### Import and export

The core data model should be format-neutral and map cleanly to genealogy standards.

Initial import/export priority:

1. GEDCOM 5.5.1.
2. GEDCOM 7.x, including extensions where possible.
3. JSON backup format for lossless AncestorArc data.
4. CSV import for people and basic events as a convenience, with a clear warning that relationships and citations may not survive.
5. Media files and ordinary folder export, preserving stable identifiers.

Import behavior must be transparent:

- Preview the number of people, families, events, sources, notes, and media references before committing.
- Show unsupported tags and lossy conversions.
- Keep the original uploaded file as an optional local archive.
- Never silently overwrite an existing tree.
- Provide a review step for duplicate or conflicting people.
- Keep stable IDs when the source format supports them.

Future compatibility targets may include Ancestry-style GEDCOM exports, Family Tree Maker exports, Gramps XML, RootsMagic exports, and other formats through explicit adapters. Treat each adapter as a documented mapping, not as an assumption that all genealogy software means the same thing.

## Wording rules

Use plain, specific language. The product should sound like a careful research instrument.

Prefer:

- “Import a family tree” over “Bring your story to life”.
- “Evidence” over “proof”.
- “Private” over “secure” when describing visibility.
- “Export a copy” over “Download your data”.
- “Unknown” over a guessed value.
- “Needs review” over “Low confidence” when the issue is a research task.

Avoid:

- “Unlock”, “seamless”, “powerful”, “revolutionary”, “AI-powered”, “journey”, “magic”, “beautifully”, and “all-in-one”.
- Empty encouragement such as “Your story starts here” unless it is tied to a real action.
- Faux warmth, exaggerated heritage language, and generic startup slogans.
- Claiming privacy, permanence, accuracy, or compatibility beyond what the implementation can demonstrate.

## Anti-slop design gate

Before keeping a component, ask:

1. Does it help someone understand lineage, evidence, privacy, or an action?
2. Could the component be pasted into a finance app or generic SaaS dashboard unchanged?
3. Is the most important state obvious without an extra pill, eyebrow, glow, or badge?
4. Does the type hierarchy express genealogy rather than marketing hierarchy?
5. Does motion explain pan, zoom, selection, or save state?
6. Does the interface remain calm at a full-tree overview and legible at person detail?
7. Does the copy describe what the product actually knows or does?

Remove anything that fails these questions unless it is essential for accessibility or task completion.

## Technical direction for the first build

Keep the first implementation small and replaceable:

- A canvas renderer based on SVG or Canvas with a separate semantic data layer.
- Pointer-driven pan and zoom with keyboard equivalents.
- A normalized internal model for persons, families/unions, events, places, sources, notes, media, and privacy.
- Local persistence first; an online sync layer later.
- Import/export adapters isolated from the UI.
- No feature should make the hosted service the only place where a user can read or recover their family data.

The next build thread should begin by implementing the canvas interaction model and the data model together. Do not start with a landing page or a dashboard shell.
