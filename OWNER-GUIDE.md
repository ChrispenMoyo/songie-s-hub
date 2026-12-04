# Songie's Hub — Owner's Guide

Everything you need to run the shop day to day. No coding is required for any
of this.

---

## 1. Logging into the admin dashboard

1. Open `/admin/login` on your website (for example
   `https://your-domain.co.zw/admin/login`).
2. Sign in with the email and password that were created during setup.

**Forgot your password?** Ask whoever set up the site to run:

```bash
pnpm admin:reset-password -- --email your@email.com --password-stdin
```

(they type a new password, press Enter, and give it to you privately).

Sessions expire after 12 hours of inactivity (and 7 days at the latest). Just
sign in again.

## 2. Adding a new product

1. Sign in → **Products** → **Add product**.
2. Fill in at least:
   - **Product name**
   - **Category** (Amity, Sparkle, SHEIN Kitchenware, …)
   - **Price** — or leave it empty to show **"Contact for price"**
3. Optional but recommended: a short descriptor (the one-liner on cards), a
   full description, and images.
4. Press **Create product**. The product exists but is only visible in the shop
   while **Published** is ticked (it is ticked by default).

## 3. Uploading and arranging product images

On the product's edit page:

- Under **Images**, choose one or more files (JPG/PNG/WebP, up to 10 MB each).
  They are resized and converted automatically — you don't need to edit photos.
- Each uploaded image has:
  - **Alt text** — a short description of the picture (good for Google and for
    visually impaired visitors).
  - **Sort order** — lower numbers come first. The first image is the one shown
    on product cards.
  - **Remove** — tick and save to take the picture off the product (it stays in
    the media library for reuse).

## 4. Editing price, availability and variants

On the product's edit page:

- **Price** — type a new amount any time. Empty = "Contact for price".
- **Compare-at price** — only shows a crossed-out original price when it is
  higher than the price. Use it for genuine specials only.
- **Availability** — In stock / Out of stock / Pre-order / Enquire.
- **Stock quantity** — optional; leave empty if you don't track stock here.
- **Options & variants** — one line per option:

  ```
  Size: 50ml | 100ml (+2.50)
  Scent: Lavender
  ```

  `(+2.50)` adds US$2.50 to that choice. A single value (like "Scent:
  Lavender") shows as a spec line. Values also power the shop's filters — for
  example a "Colour: Mint" option automatically creates a colour filter.

Press **Save changes** when done. The shop updates immediately.

## 5. Featuring or hiding a product

- **Featured** (checkbox on the product, or the "Feature" button in the product
  list): featured products appear in the homepage sections for their category —
  at most 3 per category. If none are featured, the newest products in the
  category are shown instead.
- **Published** (checkbox, or "Unpublish" in the list): hidden products stay in
  your catalogue with all their data, but shoppers can't see them. Use this
  instead of deleting.
- **Delete** (in the product list): permanent, with a confirmation page. Only
  delete when you're sure — unpublishing is usually better.

## 6. Creating and managing categories

**Categories** in the sidebar:

- The four launch categories (Amity, Sparkle, SHEIN Kitchenware, Designing
  Services) are marked **System** — you can edit their names, descriptions and
  images, but not delete them or change their links.
- **Add category** for new ranges later. Categories with products in them can't
  be deleted — move the products first, or hide the category instead.
- Inside a category you can add **Subcategories** (e.g. "Perfumes", "Hair
  care" under Amity). Deleting a subcategory never deletes products.

## 7. Design services and the portfolio

**Design services** in the sidebar:

- Each service (Poster, Invitation, Wedding card, Flyer, …) gets its own page
  with a photo gallery and an enquiry form.
- **Starting price** is optional — leave it empty for "Request a quote".
- **Price note** is a free-text label, e.g. "From US$10".
- **Your terms** is where you describe what customers can expect (timing,
  what's included). Only fill in what you're happy to commit to.
- Upload portfolio images on the service's edit page — they show on the
  service page and as previews on the design-services landing page.

## 8. WhatsApp number and store settings

**Store settings** in the sidebar:

- **WhatsApp number** — starts at `+263772455824`. Every "order on WhatsApp"
  button uses this. Change it here and the whole shop switches — no developer
  needed. Use the full international format.
- **Currency code** — 3 letters (USD by default). New products use it; existing
  products keep the currency they were created with.
- **Announcement bar** — tick "Show announcement" and write a short message to
  display above the header (e.g. seasonal specials). Untick to hide.
- **Contact & social** — optional email, Instagram, Facebook.
- **Branding** — upload a logo and favicon here when you have them.
- **Search engine defaults** — the site-wide page title and description.

## 9. What happens when a customer sends an order

1. A shopper browses the shop and adds products to their **order list** (the
   cart icon). Nothing is paid online.
2. They press **"Send order on WhatsApp"**. WhatsApp opens on their phone with
   the whole order written out — products, options, quantities, prices, their
   name/area/notes.
3. **A copy is saved** under **Orders & enquiries** in your admin, marked
   **New**. Use the status buttons (New → Contacted → Confirmed → Closed) to
   track follow-ups. You can also read the exact message and add an internal
   note.
4. You confirm availability, prices and payment in the WhatsApp chat as usual.

Important: nothing on the website is ever marked "paid". The admin record is a
reference copy of the conversation starter, not an invoice. Design enquiries
from the design-services pages are saved the same way.

## 10. Backups, images and account recovery

- **Database**: everything you type lives in one file (by default
  `data/songies-hub.db` on the server). Ask your host or developer to copy it
  regularly (daily is sensible). The images live in the media folder next to it
  (`data/media`).
- **Images**: once uploaded, an image stays in the **Media library** even after
  you remove it from a product — reuse it freely. Deleting from the library
  only works when nothing uses it any more. Deleting a whole product also
  cleans up its images automatically, but only those no other product,
  service, category or the store logo still uses.
- **Account recovery**: admin accounts are managed from the server with the
  `admin:create` / `admin:reset-password` commands (see the README's Scripts
  table). There is deliberately no "forgot password" link on the public site.

---

### Quick reference

| I want to…                    | Do this                                            |
| ----------------------------- | -------------------------------------------------- |
| Add a product                 | Products → Add product                             |
| Change a price                | Products → click the product → Price → Save        |
| Mark something sold out       | Product → Availability → Out of stock → Save       |
| Show a product on the homepage | Product → tick Featured                           |
| Temporarily remove a product  | Product → untick Published                         |
| Change the WhatsApp number    | Store settings → WhatsApp number → Save            |
| Announce something            | Store settings → Announcement → tick + text → Save |
| See customer orders           | Orders & enquiries                                 |
