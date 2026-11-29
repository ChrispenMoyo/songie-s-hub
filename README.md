# Songie's Hub

A multi-category e-commerce storefront with WhatsApp ordering and a private admin
dashboard, built for the Zimbabwean market.

- **Storefront:** curated homepage, four collections (Amity, Sparkle, SHEIN
  Kitchenware, Designing Services), product search with FTS, filters and sorting,
  an order-builder cart that hands off to WhatsApp, and a design-services
  portfolio with a structured enquiry form.
- **Admin:** secure login, dashboard, full product CRUD (images, options,
  pricing, availability, publishing), category and design-service management,
  an orders/enquiries tracker, a media library and store settings.

## Tech stack

| Layer      | Choice                                              |
| ---------- | --------------------------------------------------- |
| Framework  | Next.js 16 (App Router, TypeScript strict, SSR)     |
| Styling    | Tailwind CSS 4 with the brand token set in `globals.css` |
| Database   | SQLite (better-sqlite3) via Drizzle ORM + SQL migrations |
| Search     | SQLite FTS5 index kept in sync by triggers          |
| Auth       | scrypt password hashing, DB-backed HTTP-only sessions |
| Media      | Sharp-normalised WebP; local disk or S3-compatible storage |
| Font       | Manrope, self-hosted (`src/fonts`)                  |

## Quick start (local development)

```bash
pnpm install
cp .env.example .env          # defaults are fine locally
pnpm setup                    # migrations + the four launch categories
pnpm admin:create             # creates your owner login (prints a password once)
pnpm db:seed:demo             # OPTIONAL: labelled demo products for local QA only
pnpm dev                      # http://localhost:3000
```

Sign in at `/admin/login`.

## Scripts

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `pnpm dev`             | Dev server                                                |
| `pnpm build` / `start` | Production build / serve                                  |
| `pnpm setup`           | Apply migrations + seed categories & default settings     |
| `pnpm db:migrate`      | Apply pending SQL migrations in `./drizzle`               |
| `pnpm db:seed`         | Create the four launch categories + default settings (idempotent) |
| `pnpm db:seed:demo`    | **Dev only** — labelled demo records                      |
| `pnpm admin:create`    | Create an admin (`--email you@example.com --password-stdin`) |
| `pnpm admin:reset-password` | Reset an admin password (`--email … --password-stdin`) |
| `pnpm test`            | Unit + DB integration tests (node:test)                   |
| `pnpm typecheck`       | `tsc --noEmit`                                            |

`admin:create` without flags prompts interactively; with no password supplied it
generates a strong one and prints it **once**. Passwords are never hardcoded.

## Environment variables

Copy `.env.example` → `.env`. Nothing here is required for local dev; the
defaults produce a local SQLite database and local media folder.

| Variable                | Purpose                                                        |
| ----------------------- | -------------------------------------------------------------- |
| `APP_URL`               | Canonical origin (canonical URLs, sitemap, robots) — **set this in production** |
| `DATABASE_PATH`         | SQLite file path (`./data/songies-hub.db`)                     |
| `MEDIA_STORAGE`         | `local` or `s3`                                                |
| `MEDIA_LOCAL_DIR`       | Media folder when `local` (must be a persistent volume in production) |
| `S3_ENDPOINT` `S3_REGION` `S3_BUCKET` `S3_ACCESS_KEY_ID` `S3_SECRET_ACCESS_KEY` | Required when `MEDIA_STORAGE=s3` |
| `S3_PUBLIC_BASE_URL`    | Optional CDN base; otherwise files are served via `/media/*`   |
| `S3_FORCE_PATH_STYLE`   | `true` for MinIO-style path URLs                               |

## Database

- Schema: `src/lib/db/schema.ts`; SQL migrations: `./drizzle` (generated with
  `pnpm db:generate` after schema edits).
- `pnpm db:migrate` is idempotent and tracks applied tags in `_migrations`.
- The FTS5 search index (`products_fts`) is created and rebuilt automatically by
  the migrate step — it does not appear in Drizzle migrations.
- **Backups:** the whole database is one file plus its `-wal`/`-shm` sidecars.
  Back up the file (e.g. nightly copy while the app is stopped, or
  `sqlite3 … ".backup"` while running) and the media directory.

## Media storage

Uploads are validated (type sniffed by sharp, ≤10 MB), normalised to WebP with a
1600 px cap, stored under `uploads/<yyyy>/<mm>/<ulid>.webp` and recorded in the
`media` table. Local storage lives in `MEDIA_LOCAL_DIR`; S3 storage uses signed
requests implemented with `node:crypto` (no SDK). Keys are strictly validated
everywhere, so path traversal is impossible.

## Deployment notes

1. Provision a server with Node ≥ 20.9.
2. Set `APP_URL`, `DATABASE_PATH` and media settings in `.env`.
3. `pnpm install && pnpm setup && pnpm admin:create`.
4. `pnpm build && pnpm start` (port from `PORT`). Put a reverse proxy in front
   for HTTPS — `X-Forwarded-For` is honoured for rate limiting.
5. Schedule a backup of `DATABASE_PATH` + `MEDIA_LOCAL_DIR`.

## Project layout

```
src/
  app/
    (storefront)/     # public shop: home, shop, categories, products, search,
                      # cart, design-services, about/contact/faq/privacy/terms
    admin/            # login + (dashboard) group: products, categories,
                      # services, orders, media, settings, actions.ts
    media/[...key]/   # media streaming route
    sitemap.ts robots.ts
  components/         # header/footer, cards, rails, gallery, primitives, icons
  lib/
    server/           # db-touching modules (auth, catalogue, cart, storage…)
    settings/         # validated store-settings documents
    validation/       # form parsing helpers
  fonts/              # self-hosted Manrope
drizzle/              # SQL migrations
scripts/              # migrate / seed / seed-demo / admin CLIs
tests/                # node:test unit + DB integration tests
```

## Security model

- Every admin page sits behind a session check (`requireAdmin` in the
  `(dashboard)` layout); every mutation re-checks it server-side. There is no
  public registration.
- Sessions are opaque tokens stored as SHA-256 hashes, HTTP-only + SameSite=Lax
  cookies, absolute (7 d) and idle (12 h) expiry, login throttling and account
  lockout.
- Passwords use scrypt (N=2^16) with per-hash parameters and a dummy-hash check
  to avoid user enumeration.
- All writes go through server-side validation; slugs are unique at the DB level
  and renames create 301 redirect records.
- No secrets are sent to the browser (`NEXT_PUBLIC_` is unused).

## Known limitations

- The order flow is WhatsApp-handoff only; no online payments by design.
- Rate limiting is in-process — put a shared limiter in front if you run
  multiple instances.
- Demo seed data is clearly labelled and must never be loaded into production.
