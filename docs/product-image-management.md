# Managing Product Images — Owner Guide

How to add, review and approve product photos in the Songie's Hub admin (`/admin`).

**The one rule:** a photo goes live on the shop only after you have approved it as a picture of the **exact product** being sold — right brand, right item, right size, right colour, right pack. Until then it stays private to the admin.

---

## 1. Adding an image

1. Open **Products** and click the product (or **Add product** for a new one).
2. Scroll to the **Images** section.
3. Choose your file(s) — JPG, PNG, WebP, AVIF or GIF, up to 10 MB each. Phone photos are fine.
4. Before saving, the form shows each chosen photo at **card size** — click one to compare it **side-by-side with the current primary at detail size**. Remove any candidate you don't want.
5. Click **Create product** / **Save changes** at the bottom. The upload is resized (max 1600 px on the long edge) and converted to WebP automatically.

Every new upload starts as **Needs approval** — it never goes straight to the shop.

*Tips for good photos:* sharp and in focus, good light, the whole product in frame, label readable. Avoid photos of a different size/variant than the one you sell.

## 2. Approving the primary image

The **first image** in the gallery (lowest number in the order box) is the primary — it becomes the card picture and the main photo on the product page.

1. Look at the thumbnail and ask: *is this exactly the product I'm selling?*
2. Click **Approve** under that image. Its status chip changes to **Approved**.
3. Publishing a product requires an approved primary image — a product with no approved photo cannot be published (the Publish button explains this).

If it's the wrong product or a poor photo, click **Reject** (wrong item) or **Needs replacement** (right item, bad photo) and upload a better one.

## 3. Additional angles

Upload extra photos of the **same** product (back of pack, open jar, size comparison), then set their order to 1, 2, 3… They show as gallery thumbnails on the product page once approved. Approve them the same way as the primary.

## 4. Alt text

Each image row has an **alt text** box — describe what's in the photo, e.g. *"Amity Noir Eau de Parfum 100ml bottle, front of box"*. Alt text helps screen-reader customers and Google. Write it before saving.

## 5. Variant images (optional)

If a product has options (e.g. Size: 50ml / 100ml), the shop currently shows the primary image for every choice. If the variants look materially different, either:
- create separate products for each variant (simplest), or
- add a photo of each variant to the same product and note the variant in its alt text for now.

True per-variant image switching is a future upgrade — decide once you see how many of your products need it.

## 6. Approval statuses — what they mean

| Status | Meaning |
|---|---|
| **Needs approval** | Uploaded, awaiting your check (default for every upload) |
| **Approved** | You confirmed it shows the exact product — may be shown on the shop |
| **Rejected** | Wrong product / not usable — never shown on the shop |
| **Needs replacement** | Right product but poor quality — swap for a better photo |

Also: **No image** (the list badge for a product with no photos at all).

## 7. Finding products that need images

- **Dashboard → "Product image readiness"**: live counts of published products by status (Approved / Missing / Awaiting approval / Rejected / Replacement needed). Click a count to open the matching list.
- **Products page → "Images" filter**: show only *Missing image*, *Needs approval*, *Approved*, *Rejected* or *Replacement needed* products.
- Each row shows the current thumbnail and its status badge.

## 8. When you don't have the exact photo

Do **not** upload a lookalike, a similar product, or a random internet image. Accuracy beats a full-looking shop. Instead:

1. Leave the product as a draft (it stays hidden — that's allowed and safe).
2. Photograph the actual item when it's in stock — daylight, plain background.
3. Or use a supplier/brand photo you have permission to use (keep the email/permission note).
4. If you can only get a *close* photo, mark it **Needs replacement** so you remember to re-shoot it.

Never take images from a brand's website (e.g. Amity's) without written permission.

---

### Quick reference: where things live

| Task | Where |
|---|---|
| Upload / approve / replace / remove images | Product edit page → **Images** |
| Choose primary image | Image order box — lowest number wins |
| See what needs attention | Dashboard readiness panel, or Products → Images filter |
| Delete an unused image from the library | **Admin → Media** (only works when nothing references it) |

Deleting a whole product (via its confirmation page) also removes that
product's gallery images from the library — unless another product,
service, category or the store logo still uses them. Removing an image
from a product without deleting it always keeps the file in the library.

*A pre-change backup of your data is kept at `data/backups/2026-11-29-pre-image-approval/`.*
