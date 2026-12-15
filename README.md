# AncestorArc

AncestorArc is a privacy-first genealogy workspace. It is designed as genuine open-source software: the self-hosted application remains usable, while a future hosted edition can charge for managed infrastructure, storage, backups, processing, and support.

## Current starter release

This first slice is a dependency-free browser app with:

- a small family-tree workspace with living people private by default
- local persistence in the browser (no account or server required)
- person search and relationship-aware tree cards
- an add-person flow with privacy controls
- GEDCOM 5.5.1 export for portability

## Run locally

Open `index.html` directly, or run:

```sh
npm start
```

The app has no build step. `npm test` performs a JavaScript syntax check.

## Product direction

The intended licence is AGPL-3.0-only. The hosted product can offer free, personal, family, and professional/archive plans based on storage, backups, collaboration, automated processing, exports, and support—not on locking basic genealogy data away.

See the original product recommendation in the project brief supplied with this repository. Before launch, have counsel review contributor terms, privacy, data retention, third-party dependencies, and the final licence notice.
