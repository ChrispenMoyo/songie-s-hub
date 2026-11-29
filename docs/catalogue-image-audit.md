# Catalogue Image Audit — Songie's Hub

**Batch:** Product Image Audit, Matching & Catalogue Visual Readiness — **Phase A**
**Audit date:** 2026-11-29
**Method:** Read-only. The live database (`data/songies-hub.db` + WAL) was **copied to a temp directory** and audited there; the real database, its WAL/SHM files, and `data/media/` were not opened for writing and no asset was modified, created or deleted. Source files were read only.
**Disk at audit time:** 563 MB free on `Z:` (99% used) — constraint confirmed; no installs or bulk operations were performed.

---

## 1. Executive summary

The catalogue currently contains **no real products and no images at all**:

- **9 products exist — all 9 are self-labelled demo records** (name, slug, short description and description all carry "(demo)"), created by `scripts/seed-demo.ts` on build day (2026-11-29).
- **Zero images anywhere:** 0 rows in `product_images`, 0 rows in `media`, 0 files in `data/media/` on disk, 0 service images, 0 category images, and no store logo/favicon.
- The production seed (`scripts/seed.ts`) creates categories and settings only — it inserts **no products**. So the demo rows are the entire catalogue, and they were explicitly seeded without images (`seed-demo.ts` line 114: *"no images in the demo seed"*).

**The Phase A stop condition (spec §4.4) is triggered:** there are no real products, and no authorised exact product images exist. Per the spec, this audit completes the inventory, reports what the owner must supply, and **no catalogue or imagery is fabricated**. No implementation changes were made in Phase A.

There is also a silver lining: because the media store is empty, there are no corrupt files, no duplicates, no misassigned images, no placeholder photos pretending to be products, and no reference-integrity breakage to remediate. The image *pipeline* code is sound in most respects, with three pre-existing defects found in the reference-safety logic (§7) that should be fixed in Phase D/F before any real images are uploaded.

**Launch risk:** all 9 demo products are currently **published** (`is_active = 1`) and 7 of them are **featured** on the homepage, with demo prices. The public storefront is therefore displaying a demo catalogue with no images. Remediation is an owner decision (§8) — per spec §7.5 nothing was silently unpublished in this audit.

---

## 2. Headline counts (real, from the audited database)

| Metric | Value |
|---|---|
| Products (total) | **9** |
| Products published (`is_active = 1`) | **9** |
| Products featured (`is_featured = 1`) | **7** (IDs 6 and 9 not featured) |
| Products with 0 images | **9** |
| Products with 1 image | 0 |
| Products with 2+ images | 0 |
| `product_images` rows | 0 |
| `media` library rows | 0 |
| Media files on disk (`data/media/`) | 0 (directory empty) |
| Categories | 4 (all system: Amity Products, Sparkle Products, SHEIN Kitchenware, Designing Services) |
| Categories with an image | 0 |
| Subcategories | 0 |
| Product option groups / values | 4 / 7 |
| Design services | 1 ("Poster Design (demo)", active) |
| Service images | 0 |
| Enquiries (draft) | 2 (1 order, 1 design) |
| Admin users | 1 |
| Slug redirects | 0 |

### Status summary (spec §4.3 statuses)

| Status | Products | Notes |
|---|---|---|
| `READY` | **0** | A file existing would not be sufficient to mark READY; nothing exists at all. |
| `NEEDS IMAGE` | **9** | Every product. Additionally every record is a demo placeholder. |
| `NEEDS BETTER IMAGE` | 0 | No images to judge. |
| `NEEDS MATCH CONFIRMATION` | 0 | No images to verify. |
| `TECHNICAL IMAGE ERROR` | 0 | No assets exist. |
| `NOT PUBLISHED / REVIEW` | 0 | All 9 are published — the opposite problem: published demo data (§8). |

---

## 3. Storage and disk-space assessment

| Item | Size |
|---|---|
| `data/songies-hub.db` | 180 KB |
| `data/songies-hub.db-wal` | 243 KB |
| `data/songies-hub.db-shm` | 32 KB |
| `data/media/` | 0 B (empty) |
| Free space on `Z:` | **563 MB** (99% full) |

Disk-space risk from imagery is low at this catalogue's scale: the pipeline caps sources at 10 MB and normalises to WebP with a 1600 px longest edge (`src/lib/server/media.ts`), so a realistic first catalogue (≈30 products × 2–3 images) would land around 10–30 MB of WebP. No bulk conversion is needed or planned; no new dependencies are required (`sharp` is already installed).

---

## 4. Product-by-product inventory

All fields below are read from the audited database. SKUs and brands are empty on every product. No product has a subcategory. All timestamps are build-day (2026-11-29).

| ID | Name (as stored) | Category | Price (demo) | Published | Featured | Options (values) | Images | Alt text | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Amity Noir Eau de Parfum (demo) | Amity Products | $18.50 (compare $22.00) | Yes | Yes | Size: 50ml (+$0), 100ml (+$9.00) | **0** | — | `NEEDS IMAGE` |
| 2 | Amity Rose Body Mist (demo) | Amity Products | $8.50 | Yes | Yes | — | **0** | — | `NEEDS IMAGE` |
| 3 | Amity Hair Food Jar (demo) | Amity Products | enquiry-only (no price) | Yes | Yes | Volume: 250g | **0** | — | `NEEDS IMAGE` |
| 4 | Sparkle Dishwashing Liquid (demo) | Sparkle Products | $2.50 | Yes | Yes | Bottle size: 500ml (+$0), 1L (+$1.50) | **0** | — | `NEEDS IMAGE` |
| 5 | Sparkle Multi-Surface Cleaner (demo) | Sparkle Products | $3.00 | Yes | Yes | — | **0** | — | `NEEDS IMAGE` |
| 6 | Sparkle Gel Bleach (demo) | Sparkle Products | $3.50 | Yes | No | — | **0** | — | `NEEDS IMAGE` |
| 7 | Non-stick Frying Pan 24cm (demo) | SHEIN Kitchenware | $12.00 | Yes | Yes | — | **0** | — | `NEEDS IMAGE` |
| 8 | Stackable Food Containers, set of 3 (demo) | SHEIN Kitchenware | $9.00 | Yes | Yes | Colour: White, Mint | **0** | — | `NEEDS IMAGE` |
| 9 | Silicone Utensil Set (demo) | SHEIN Kitchenware | $11.00 | Yes | No | — | **0** | — | `NEEDS IMAGE` |

**Demo/placeholder assessment:** 9 of 9 products are placeholders. This is established from the records themselves — every name/slug ends in `(demo)` and every description says "Demo listing for QA." No inference from vague names was needed. Product identity details (brand, exact model, pack size, scent) are absent or demo-level, so **no exact-match verification is possible against any image** — which is precisely why none can be marked `NEEDS MATCH CONFIRMATION` or `READY`.

**Variant notes for future matching (spec §5.1):** products 1, 4 and 8 have size/colour options whose values would each need their own verified image if variant-specific imagery is adopted (e.g. 50 ml vs 100 ml Amity Noir bottles are materially different; White vs Mint containers must not be swapped). The schema currently has **no link between `product_images` and option values** — see §7.

---

## 5. Media inventory

There is nothing to inspect technically — `media` has 0 rows and `data/media/` contains 0 files. The checks the spec requires were still executed generically so the result is evidence, not assumption:

- **Format/MIME, size, dimensions, aspect ratio:** n/a — no rows/files.
- **Decode check:** n/a — nothing to decode (the sharp-based pipeline would have been used).
- **Blur / lighting / crop / blank / corrupt:** n/a.
- **Duplicate images:** none possible (0 assets).
- **One image reused across unrelated products:** none possible (`product_images` is empty).
- **Reference check ("do not delete unused files until references are checked"):** no files exist, so no deletions were considered. Referential integrity of existing links is vacuously clean: 0 `product_images`→`media` misses, 0 `service_images`→`media` misses, 0 orphan `media` rows, all 4 `categories.image_media_id` are NULL.

For the record, the storage layer that *would* hold these files is sound on inspection: keys are server-generated (`uploads/YYYY/MM/<ulid>.webp`), validated against a strict pattern before every read/write/delete, and resolved paths are containment-checked against the media directory (path-traversal defence). The serving route (`src/app/media/[...key]/route.ts`) only ever emits `Content-Type: image/webp` with immutable caching, 404s on invalid keys, and redirects to short-lived signed URLs in S3 mode.

---

## 6. Services / portfolio imagery

| Service | Active | Price label | Images | Status |
|---|---|---|---|---|
| Poster Design (demo) | Yes | "From US$10" | **0** | `NEEDS IMAGE` — needs a genuine portfolio sample (owner's own work) or a clearly-labelled branded illustration |

The Designing Services category itself has no image either. Per spec §6.2, portfolio images must be the owner's genuine work and labelled as portfolio pieces — nothing may be sourced to fill this gap.

---

## 7. Pipeline and admin findings (code inspection — no changes made)

These are pre-existing defects/gaps relevant to later phases. They are **reported only** in Phase A.

### 7.1 Defect: reference-checked delete can delete in-use media (P1)

`deleteMediaIfUnused()` in `src/lib/server/media.ts:143-165` chains three `count(*)` queries with `??`:

```ts
const usageCount =
  db.select({ n: sql<number>`count(*)` }).from(productImages)...get()?.n ??
  db.select({ n: sql<number>`count(*)` }).from(serviceImages)...get()?.n ??
  db.select({ n: sql<number>`count(*)` }).from(categories)...get()?.n ?? 0;
```

An SQL `count(*)` **always returns a row** (`n = 0` when there are no matches), and `0` is not nullish — so the `??` chain stops at the first query. Consequence: a media row used **only** by a service image or a category image reports `usageCount = 0` and is deleted, cascading the `service_images` row (FK cascade) or silently nulling `categories.image_media_id`, and removing the file. Product-only usage happens to be protected only because the product count is evaluated first. This must be fixed (sum the three counts, or OR them) **before** the owner uploads real images and starts cleaning up the library.

### 7.2 Defect: store logo/favicon are not counted as references (P1)

`listUsedMediaIds()` (`src/lib/server/media.ts:124-137`) covers `product_images`, `service_images` and `categories.image_media_id` — but not `store_settings` `logoMediaId`/`faviconMediaId`. A logo in use by the storefront would appear "unused" in the library's cleanup hint, and combined with 7.1 could be deleted while still referenced. (Both are currently `null`, so no live damage exists.)

### 7.3 Minor: failed DB insert after a successful file write orphans the file

`uploadImage()` writes the object to storage **before** inserting the `media` row. If the insert fails, the file remains on disk with no row (an unreferenced orphan, invisible to the library). Low severity; worth a cleanup-on-failure in Phase F.

### 7.4 Gap: no image-approval state exists anywhere

The schema has no approval/readiness field (spec §7.2's `MISSING / PENDING_REVIEW / APPROVED / REJECTED / REPLACEMENT_NEEDED`). Primary image selection is implicit (`sort_order` 0). There is **no publishing safeguard**: `src/app/admin/actions.ts` saves `isActive` from the form without checking for any image, so products can be published with zero images — which is exactly the state of all 9 current products.

### 7.5 Admin UI gaps (vs spec §7.1/§7.3/§7.4)

- Product form (`src/app/admin/(dashboard)/products/product-form.tsx`) already has: multi-upload with accept-list, per-image alt text, per-image sort order, remove checkbox, thumbnail of saved images, and the "first image = card image" rule. It lacks: preview of **newly selected** files before save, card/detail-size candidate comparison, an explicit primary-image control, upload progress, approval status display, and variant association.
- Product list shows Product / Category / Price / Status / Actions — **no thumbnail, no image count, no image status, no filters**.
- Dashboard shows product/service/enquiry counts but **no image-readiness counts**.

### 7.6 No media tests

The 31 existing tests (19 in `tests/unit.test.ts`, 12 in `tests/db.test.ts`) cover money/slugs/cart/WhatsApp/FTS/auth/CRUD well, but **nothing covers `uploadImage`, storage keys, or delete-safety**. Phase F must add the spec §11 upload/validation suite.

### 7.7 Storefront baseline (mostly compliant already)

- `ProductImage` (`src/components/ui.tsx:124`) falls back to a neutral muted box with an icon and sr-only "No image available" — clearly **not** a fake product photo, as spec §8 requires. Currently every product on the public site renders this fallback.
- Frames are aspect-square with `object-contain`, so packaging is never cropped or distorted; `next/image` handles sizing/priority/lazy-loading and prevents layout shift.
- The category rail and homepage hero are category/name-driven, not product-cutout-driven, so there is no category-artwork-as-product-photo issue.
- Once approval status exists, cards/featured/gallery queries must filter to approved images only (small Phase E change).

---

## 8. Stop condition — what the owner must supply (spec §4.4 / §6)

Phase A cannot proceed to matching (Phase B) or sourcing (Phase C) without owner input. Required:

1. **Decision on the demo catalogue** (blocking): keep the 9 demo products (recommend unpublishing until replaced), or delete them once real products exist. Nothing will be deleted by the agent without that instruction.
2. **Real product list** per category: exact name/model, brand, SKU (if any), size/volume, scent/colour variants, pack quantity, real price (incl. a price for Amity Hair Food, currently enquiry-only) and description.
3. **Owner photographs** of the actual items — preferred source #1 per spec §6.1. Phone photos are acceptable if sharp, well-lit, label-readable, full product in frame.
4. **Amity:** written confirmation of what may be used — owner photos, supplier-authorised brand photography, or neither. The Amity reference website is off-limits until authorisation is confirmed.
5. **Sparkle:** front-facing packaging photos with readable labels, one per product type (dishwashing vs surface cleaner vs bleach must be visually distinct).
6. **SHEIN Kitchenware:** per item — the listing/SKU reference the item was ordered against, plus confirmation the owner may use those images; the "not affiliated with SHEIN" disclaimer should remain.
7. **Design services:** 1+ genuine portfolio samples (owner's own work) or approval to use a labelled branded illustration.
8. **Store branding:** logo / favicon decision (both currently unset).
9. **Authorisation basis** for any supplier-provided images, recorded per product.

---

## 9. Proposed implementation plan (minimal — for approval, not yet implemented)

Sequenced to respect the disk constraint and the "smallest safe change" rule.

### Phase B/C — matching & sourcing (owner-driven)
Blocked on §8 inputs. No image will be auto-attached or auto-approved; AI/search suggestions, if any, remain candidates requiring owner approval. No new dependencies; no external/paid services.

### Phase D — readiness model, admin workflow, safeguards
1. **One additive migration** (`0001_image_approval`): `ALTER TABLE product_images ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'pending_review'` (+ optional `approved_by`/`approved_at`). `MISSING` stays derived (0 images ⇒ MISSING) — no extra column. Legacy/absent rows default to `pending_review`, satisfying "never auto-approve because a file exists". Rollback: restore DB backup or `DROP COLUMN` (SQLite ≥3.35). Process per spec §10: backup DB (file copy incl. WAL), apply to a copy first, verify, then live.
2. **Publishing guard** in `src/app/admin/actions.ts`: block *new* activations without an approved primary image; already-published products are never silently unpublished on edit — they show a visible `NEEDS APPROVAL` warning and enter the remediation list (§8 decision gates that).
3. **Product list**: add thumbnail, image count, image status columns and filters (missing/pending/approved/rejected/replacement) + quick edit.
4. **Dashboard**: 4 real counts (published+approved / missing / pending / replacement-needed), each linking to its filtered list.
5. **Product form**: pre-save preview of chosen files at card & detail sizes, explicit primary-image radio, approval status display, lightweight drag-drop only if it stays dependency-free.

### Phase E — storefront
Small query-level changes: cards/featured/gallery render only approved images; keep the existing neutral fallback, aspect frames and `object-contain`; verify variant/image pairing if variant images are ever adopted (defer the schema link until the owner confirms the need — proportionate to a small shop).

### Phase F — safety & tests
Fix §7.1 (`??` chain → OR/sum of counts) and §7.2 (include store settings logo/favicon in `listUsedMediaIds`); cleanup on failed insert (§7.3); document max file size (10 MB) and pixel cap (1600 px edge). Add the spec §11 suites: upload/validation (fake extension, unsupported, oversized, excessive dimensions, corrupt, safe keys, traversal, failed-upload safety, referenced-delete protection incl. service/category/logo cases, replacement keeps valid refs), approval/publishing (no publish without approved primary; pending/rejected blocked; featured/search exclusions; no silent mass-unpublish), admin (preview, primary, reorder, alt, filters, dashboard counts match DB), storefront (approved images only, no broken URLs, fallback is not a photo). Re-run all 31 existing tests + typecheck + production build. Disk check before any operation.

### Deliverables after implementation
`docs/catalogue-image-review.md` (per-product review sheet) and `docs/product-image-management.md` (owner guide), per spec §12.

---

*Phase A exit criteria met: accurate inventory delivered (§2, §4–§6), image-gap report complete (§8), zero destructive changes made, zero dependencies installed, zero disk-consuming operations.*
