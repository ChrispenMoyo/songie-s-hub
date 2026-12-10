# Songie's Hub --- Product Gallery & Admin Reliability Upgrade

## Agent execution brief

**Project:** Songie's Hub\
**Area:** `/admin`, product data/media, storefront product imagery,
homepage marquee\
**Priority:** High\
**Change type:** Functional upgrade and reliability audit\
**Primary rule:** Improve the requested product-image and admin
workflows without redesigning unrelated parts of the site or changing
existing business logic.

------------------------------------------------------------------------

## 1. Objective

Implement and verify three related improvements:

1.  Allow an administrator to upload and manage **any number of images
    per product**.
2.  Audit the complete `/admin` experience and repair broken,
    incomplete, confusing, or unreliable functionality. A non-technical
    administrator must be able to add, edit, and delete products
    confidently and smoothly.
3.  Update the storefront image marquee so it displays **exactly one
    image per product**: that product's first/primary image. Additional
    gallery images must never cause the same product to appear more than
    once in the marquee.

Do not treat this as a visual-only task. The data model, persistence,
media handling, server-side validation, admin UI, storefront queries,
and tests must all agree.

## 2. Non-negotiable scope and safety rules

-   Inspect the existing implementation before changing it. Identify the
    actual framework, database, ORM, media storage, admin routes,
    product schema, and marquee implementation from the repository; do
    not assume this brief's descriptions are perfectly aligned with the
    current code.
-   Preserve the existing Songie's Hub design system, brand styling,
    responsive behaviour, routes, product fields, categories, order
    flow, WhatsApp handoff, authentication, and permissions unless a
    change is strictly required for these tasks.
-   Do not remove, rename, or silently reinterpret existing product
    data.
-   Do not introduce demo data, fake upload success, placeholder
    controls, or client-only persistence for production data.
-   Do not break existing products that currently have only one image or
    no image.
-   Do not impose an arbitrary maximum image count. The admin may add as
    many images as the existing storage/provider and sensible technical
    limits permit. If the provider has a hard limit, surface it clearly
    and document it rather than silently truncating the gallery.
-   Never expose storage secrets, private upload credentials, or
    server-only configuration to the browser.
-   Keep destructive actions deliberate and recoverable where practical.
    Ask for confirmation before deleting a product or removing an image.
-   Avoid unrelated refactors. Keep changes focused, reviewable, and
    documented.
-   Do not push or deploy unless explicitly instructed. Finish with a
    local verification report and stop for review.

## 3. Phase 0 --- Repository and current-state audit

Before implementation:

1.  Inspect the repository structure and relevant documentation.
2.  Locate:
    -   Product database schema/model and migrations.
    -   Product create, update, delete, list, and detail operations.
    -   Admin product pages, forms, actions, and API/server endpoints.
    -   Authentication, authorization, and admin session checks.
    -   Existing image upload/storage implementation and configuration.
    -   Storefront product image rendering.
    -   Homepage marquee/auto-scrolling strip data source and rendering
        component.
    -   Existing tests and test scripts.
3.  Trace the full lifecycle of a product:
    -   Create product.
    -   Upload/select image(s).
    -   Save product.
    -   Reload admin page.
    -   Edit product fields and gallery.
    -   Reorder gallery images.
    -   Remove an image.
    -   Delete product.
    -   Confirm storefront and marquee reflect the persisted state.
4.  Run the existing test suite, lint/type checks, and production build
    before editing. Record baseline failures separately from regressions
    introduced by this work.
5.  Identify any existing defects in the admin area, including
    non-functional buttons, missing form validation, broken
    loading/error states, stale data, incorrect redirects, inaccessible
    controls, and operations that report success without persisting
    changes.

Create or update a concise audit checklist in the implementation notes.
Do not start broad rewrites before understanding the current
implementation.

## 4. Phase 1 --- Multiple product images

### 4.1 Data model and persistence

Implement a proper one-to-many relationship between products and product
images, using the repository's established database/ORM conventions.

The data model must support:

-   One product having zero, one, or many images.
-   A stable unique identifier for every image record.
-   The image's persisted storage URL/path or provider identifier.
-   A deterministic display order.
-   A clear primary/first image.
-   Creation metadata where consistent with the current schema.
-   Safe association of every image with exactly one product.

**Preferred approach:** use a dedicated product-image/gallery table or
equivalent normalized structure, with a `productId` foreign key and an
integer `sortOrder`. Enforce referential integrity. Use cascading
cleanup only where it is safe and consistent with the storage provider;
database deletion alone may not delete the actual stored file.

Do not store a growing list of image URLs in a field that is already
intended for a single image unless the existing architecture makes that
the safest compatible migration. Prefer a normalized relation.

### 4.2 Backward compatibility and migration

-   Inspect the current single-image field and all its consumers.
-   Preserve every existing product image.
-   Migrate each existing product's current image into its gallery as
    the first image (`sortOrder = 0` or equivalent).
-   Keep a compatibility accessor or update every consumer in a
    controlled migration so no page unexpectedly loses its image.
-   Ensure products without an image remain valid.
-   Make the migration safe for existing production-like data and
    document the migration/rollback considerations.
-   Do not run destructive migrations or reset the database.

### 4.3 Admin gallery interface

Update the product create and edit forms with a clear **Product images**
section.

The administrator must be able to:

-   Select/upload multiple images in one action.
-   Add more images later without replacing the existing gallery.
-   See image previews before saving where supported.
-   See persisted images when reopening an existing product.
-   Reorder images using simple, understandable controls (drag-and-drop
    if already supported/reliable, otherwise clear move-left/move-right
    or up/down controls).
-   Identify which image is first/primary.
-   Remove an individual image without deleting the product.
-   Cancel a pending upload or remove a newly selected image before
    saving.
-   Understand upload progress, successful completion, and failures.
-   Retry a failed upload without losing the rest of the form.
-   Receive clear feedback if an image type, size, or upload is
    rejected.

The first image in the saved order is the primary image. Make this rule
explicit in the UI, for example: **"First image --- used as the main
product image and in the homepage strip."**

The interface should be understandable to a non-technical person. Use
plain language, visible labels, sensible defaults, and helpful empty
states. Avoid requiring the administrator to understand URLs, storage
paths, JSON, or database concepts.

### 4.4 Upload and media handling

-   Reuse the project's current media storage provider and established
    upload patterns where possible.
-   Upload through a secure server-side flow or a correctly scoped
    signed-upload flow.
-   Validate file type and size on the server, not only in the browser.
-   Allow common web image formats supported by the current storefront
    (at minimum verify JPEG, PNG, and WebP; include other formats only
    if the current image pipeline supports them).
-   Prevent non-image files from being accepted as product images.
-   Use safe, unique storage names; do not trust user-supplied filenames
    as storage keys.
-   Ensure uploaded files are actually persisted and their references
    are saved to the database.
-   Handle partial failure correctly: if one image fails, do not falsely
    report the entire gallery as saved. Preserve successful uploads and
    allow retry/removal of failed items.
-   Avoid orphaned files when an upload succeeds but the database save
    fails. Where immediate cleanup is not reliable, record the orphan
    condition and provide a safe cleanup strategy.
-   When an image is removed from a product, remove its database
    association and delete the underlying stored object only if it is
    confirmed to belong to this product and is not referenced elsewhere.
-   Never delete an image file before the database operation is safely
    coordinated; avoid a failure leaving a product pointing at a missing
    image.
-   Keep storage credentials and privileged provider operations
    server-side.
-   Use the project's existing image optimization and rendering
    approach. Do not bypass configured remote-image allowlists or
    security controls.

### 4.5 Ordering and consistency

-   Persist gallery order, not just temporary client state.
-   On every admin reload, render the saved order.
-   Reordering must update the primary image deterministically.
-   Ensure concurrent or repeated save requests do not duplicate image
    records.
-   Use transactions where supported for database changes that must
    succeed or fail together.
-   Make update operations idempotent where practical.

## 5. Phase 2 --- Full `/admin` functionality audit and repair

Audit every admin feature and every visible control, not only the
product gallery. The goal is to ensure that all existing admin functions
perform their intended tasks reliably.

### 5.1 Admin-wide audit

For each admin page and action:

-   Confirm the control is connected to a real handler.
-   Confirm the handler performs the intended server-side operation.
-   Confirm permissions are checked on the server.
-   Confirm changes persist in the database/storage.
-   Confirm the UI refreshes or navigates to the correct state after
    success.
-   Confirm errors are visible and understandable.
-   Confirm loading/submitting states prevent accidental duplicate
    submissions.
-   Confirm empty states and invalid input are handled.
-   Confirm keyboard and mobile usability are reasonable.

Do not assume a button works because it renders or because a click
handler exists. Verify the resulting persisted state.

### 5.2 Product create workflow

The create-product workflow must:

1.  Present all currently supported product fields with clear labels.
2.  Validate required fields and field formats before submission.
3.  Explain validation errors next to the relevant fields.
4.  Support adding multiple images.
5.  Prevent accidental duplicate submissions while saving.
6.  Persist the product and its gallery.
7.  Display a clear success message only after the server confirms
    persistence.
8.  Return the administrator to a useful state (for example, the saved
    product's edit page or product list) without losing context.
9.  Ensure the newly created product appears correctly in the admin list
    and storefront according to the site's existing publish/visibility
    rules.

### 5.3 Product edit workflow

The edit workflow must:

-   Load the latest saved product values and complete gallery.
-   Preserve existing images unless the administrator explicitly removes
    them.
-   Allow adding images without replacing existing ones.
-   Allow image reordering and removal.
-   Save product fields and gallery changes reliably.
-   Prevent stale form state from silently overwriting newer server
    data.
-   Show meaningful save/error feedback.
-   Handle a product that has no images.
-   Handle a product whose image URL is no longer available without
    crashing the form.

### 5.4 Product deletion workflow

-   Require an explicit confirmation step that identifies the product
    being deleted.
-   Explain that deletion is destructive.
-   Delete the product's database record and associated gallery records
    consistently.
-   Clean up owned media objects safely, without deleting shared assets.
-   Handle foreign-key constraints and related records according to
    existing business rules.
-   If deletion is blocked, explain why and leave the product intact.
-   Remove the product from admin lists and storefront queries after
    successful deletion.
-   Do not show success until the operation is confirmed.

### 5.5 Other admin functions

Inspect every other existing admin section and action. Examples may
include categories, orders, site content, settings, or dashboard
summaries if those features exist in the repository.

For each existing feature, verify that it: - Loads real persisted
data. - Saves changes to the correct source of truth. - Has working
create/edit/delete actions where intended. - Has working search,
filters, sorting, and pagination where present. - Handles empty,
loading, success, and error states. - Does not expose admin-only data or
actions to unauthorised users.

Do not invent new admin modules or expand the product scope. Repair what
already exists and document any feature that cannot be completed because
an external service or missing configuration is required.

### 5.6 Admin usability standards

The admin should feel safe and straightforward for a non-technical
operator:

-   Use plain labels such as "Add product", "Save changes", "Remove
    image", and "Delete product".
-   Make primary actions visually obvious.
-   Keep destructive actions visually distinct and
    confirmation-protected.
-   Disable or guard actions while a request is in progress.
-   Show a clear success or failure message after each operation.
-   Preserve entered form data after recoverable errors.
-   Avoid raw stack traces, database errors, or provider responses in
    the interface.
-   Use helpful empty states and short instructions.
-   Ensure the product form and gallery work on mobile and desktop.
-   Do not rely on colour alone to communicate errors or success.

## 6. Phase 3 --- Homepage marquee: one image per product

### 6.1 Required behaviour

The homepage marquee/image strip must display **one image per product**,
regardless of how many gallery images that product contains.

For every product included in the marquee:

-   Select only its first/primary image according to the persisted
    gallery order.
-   Never flatten the full gallery into the marquee's image list.
-   Never show two or more images belonging to the same product in one
    marquee sequence.
-   Additional gallery images remain available to the product
    detail/gallery experience, but must not appear as separate marquee
    entries.
-   A product with no image must be skipped gracefully; do not render a
    broken image or placeholder unless the existing design explicitly
    requires one.

### 6.2 Data/query implementation

-   Find the actual data source used by the marquee.
-   Update the query/selector so it retrieves one primary image per
    product.
-   Prefer selecting the first ordered gallery image at the product
    level, rather than fetching all images and flattening them.
-   Ensure the selection is deterministic: order by `sortOrder`, then a
    stable tie-breaker such as creation time or ID.
-   If a legacy single-image field remains during migration, define one
    consistent fallback rule. Do not accidentally select a secondary
    gallery image as primary.
-   Ensure duplicate product records are not introduced by joins or
    mapping logic.
-   Preserve the existing marquee product ordering, category pattern,
    animation, speed, responsive layout, and visual treatment unless a
    small change is essential to prevent duplicates.

### 6.3 Expected result

Example:

  Product               Saved gallery               Marquee output
  --------------------- --------------------------- ----------------
  Amity Perfume A       image 1, image 2, image 3   image 1 only
  Sparkle Cleaner B     image 1, image 2            image 1 only
  Shein Kitchenware C   image 1                     image 1 only
  Design Service D      no images                   omitted

The marquee should still show one item for each eligible product in its
existing sequence. It must not show all gallery images from one product
before moving to the next product.

## 7. Phase 4 --- Storefront compatibility

Although the marquee has a strict one-image-per-product rule, other
storefront product surfaces should continue to work correctly.

-   Product cards should use the primary/first image unless the existing
    design intentionally uses another image-selection rule.
-   Product detail pages or product previews may display the complete
    gallery if such a feature exists or is part of the current product
    presentation.
-   Cart, order-builder, and WhatsApp handoff data must remain
    unchanged.
-   Search, category filtering, featured products, and product
    availability must continue to work.
-   Products with one image must behave exactly as before.
-   Products with multiple images must not cause duplicate product
    cards, duplicate search results, or duplicate marquee entries.

Do not build a new product-detail gallery UI unless one is already
present and needs to be connected to the new data model. The requested
change is multi-image management plus the marquee's primary-image rule.

## 8. Phase 5 --- Testing and verification

Add or update automated tests using the project's existing test
framework and conventions.

### 8.1 Data and migration tests

-   Existing single-image products migrate with that image as gallery
    image 1.
-   Products with no image remain valid.
-   A product can have multiple associated images.
-   Image ordering is persisted and stable.
-   Removing one image does not remove other images or the product.
-   Deleting a product removes its gallery associations.
-   Referential integrity is enforced.

### 8.2 Upload tests

-   Multiple images can be selected and uploaded in one workflow.
-   Adding images later preserves existing images.
-   Unsupported file types are rejected.
-   Oversized files are rejected according to configured limits.
-   Upload failures are reported clearly.
-   A failed database save does not falsely report success.
-   Retrying does not create duplicate image records.
-   Removing an image cleans up its owned storage object safely.

Use mocked storage in automated tests where appropriate, but also
perform a real end-to-end upload test in the configured
development/staging environment if credentials are available. Never
claim real storage has been verified if only mocks were used.

### 8.3 Admin end-to-end tests

Verify the complete administrator journeys:

1.  Open `/admin` while unauthenticated --- access is denied or
    redirected according to the existing auth design.
2.  Open `/admin` as an authorised administrator --- dashboard loads.
3.  Create a product with several images.
4.  Confirm the product and all images persist after a full reload.
5.  Edit the product's fields.
6.  Add another image without losing the original images.
7.  Reorder images and reload to confirm the order persists.
8.  Remove one image and confirm the remaining images stay intact.
9.  Attempt an invalid submission and confirm helpful validation is
    shown.
10. Delete a test product after confirmation and confirm it disappears
    from admin and storefront data.
11. Attempt a forbidden admin action as a non-admin user, if the
    application supports non-admin accounts --- the server must reject
    it.

### 8.4 Marquee tests

Create a fixture with: - One product containing several images. - One
product containing one image. - One product containing no images.

Assert that: - The multi-image product appears once. - Its first ordered
image is selected. - No secondary image from that product appears. - The
single-image product appears once. - The no-image product is omitted. -
Product ordering remains consistent with the existing marquee rules.

### 8.5 Regression checks

Run the repository's relevant checks, including where configured:

-   Unit and integration tests.
-   Admin and product workflow tests.
-   TypeScript/type checks.
-   Lint.
-   Database schema validation.
-   Migration validation against a safe local/test database.
-   Production build.
-   Responsive smoke checks for admin and storefront.

Do not hide, skip, weaken, or delete existing tests just to obtain a
green result. Report pre-existing failures separately.

## 9. Definition of done

This task is complete only when all applicable conditions below are
satisfied:

-   [ ] Admin can add multiple images to a new product.
-   [ ] Admin can add more images to an existing product without
    replacing its gallery.
-   [ ] Admin can view, reorder, and remove individual images.
-   [ ] The first saved image is consistently treated as the primary
    image.
-   [ ] Existing single-image products remain intact and compatible.
-   [ ] Product creation works end to end and persists after reload.
-   [ ] Product editing works end to end and persists after reload.
-   [ ] Product deletion works end to end, with confirmation and safe
    media cleanup.
-   [ ] Every existing `/admin` control and feature has been audited.
-   [ ] Broken or incomplete admin functions within scope have been
    fixed.
-   [ ] Admin actions have appropriate server-side authentication and
    authorisation.
-   [ ] Loading, validation, success, and error states are
    understandable.
-   [ ] The marquee displays at most one image per product.
-   [ ] The marquee always uses the first/primary image.
-   [ ] Products without images do not break the marquee.
-   [ ] Storefront search, categories, product cards, and order flow
    still work.
-   [ ] Automated tests cover gallery, admin CRUD, and marquee
    behaviour.
-   [ ] Lint, type checks, tests, and production build results are
    recorded.
-   [ ] Documentation and environment/configuration requirements are
    updated.
-   [ ] No unrelated design or business logic has been changed.
-   [ ] No deployment or push has been performed without explicit
    approval.

## 10. Required implementation report

At completion, provide a concise but evidence-based report containing:

1.  **Audit findings:** every admin area inspected and any defects
    found.
2.  **Root causes:** what was broken or incomplete and why.
3.  **Changes made:** files/modules/schema/routes/components changed and
    the purpose of each.
4.  **Database changes:** migration name, compatibility strategy, and
    how existing images were preserved.
5.  **Media handling:** storage provider used, upload flow, validation
    limits, cleanup behaviour, and any required environment variables.
6.  **Admin verification:** results for create, read/list, edit, image
    add/reorder/remove, and delete.
7.  **Marquee verification:** explain how the query/selector guarantees
    one first image per product; include test evidence.
8.  **Test results:** exact commands run and pass/fail counts.
    Distinguish automated mocks from real storage tests.
9.  **Outstanding issues:** anything blocked by missing credentials,
    external configuration, or pre-existing defects.
10. **Deployment status:** explicitly state that no push/deployment was
    performed unless separately authorised.

## 11. Execution order

Follow this order and do not skip ahead:

1.  Audit current implementation and record baseline checks.
2.  Design the smallest compatible gallery data-model change.
3.  Implement and validate the migration/backward compatibility.
4.  Implement secure multi-image upload and persisted gallery ordering.
5.  Update admin create/edit/remove/reorder workflows.
6.  Audit and repair all existing admin functionality.
7.  Update marquee data selection to one first image per product.
8.  Run automated tests and end-to-end regression checks.
9.  Run lint, type checks, schema/migration checks, and production
    build.
10. Write the implementation report and stop for review.

**Final instruction to the agent:** Work against the actual repository
and verify behaviour, not appearances. Do not mark an operation complete
merely because its UI exists. Do not deploy. Stop after producing the
evidence-based report for review.
