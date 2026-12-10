# SONGIE'S HUB — COLOUR PALETTE UPDATE ONLY
## Approved visual direction: Deep Plum, Lavender, Mauve, Cream, Champagne and Gold

**Project:** Songie's Hub  
**Repository:** https://github.com/ChrispenMoyo/songie-s-hub.git  
**Branch:** main  
**Scope:** Visual colour-system update only

## 1. Objective

Update the existing Songie's Hub application so its overall colour palette and visual atmosphere follow the attached reference image.

The desired direction is **elegant feminine luxury**: deep plum, lavender, mauve, soft cream, champagne and refined gold.

This is strictly a colour update. The existing application must continue to work exactly as it does now.

> **Change colours only. Do not change functionality, content, page structure, layout, component behaviour, routes, database, APIs or business logic.**

## 2. Approved palette

Use these exact brand colours:

| Token | Colour | Hex | Intended use |
|---|---|---|---|
| `plum-900` | Deep Plum | `#3B0D4D` | Main navigation, strong headings, primary buttons, dark brand surfaces |
| `lavender-500` | Lavender | `#A788C8` | Secondary accents, selected states, subtle emphasis |
| `mauve-300` | Mauve | `#C9A7D8` | Soft cards, chips, secondary surfaces and decorative accents |
| `cream-50` | Cream | `#F8F5FF` | Main page background, light panels and content surfaces |
| `champagne-100` | Champagne | `#F6E7D7` | Warm secondary backgrounds and subtle promotional surfaces |
| `gold-500` | Refined Gold | `#D4AF37` | Premium details, small icons, borders, rating stars and restrained highlights |

Supporting neutrals, only where needed:

| Token | Hex | Use |
|---|---|---|
| `white` | `#FFFFFF` | Product cards and clean panels |
| `ink` | `#291532` | Main text on light surfaces |
| `muted` | `#74677A` | Secondary text and metadata |
| `border` | `#E9DDED` | Subtle borders and dividers |
| `plum-950` | `#260832` | Deepest plum surfaces when extra contrast is needed |

Do not introduce another competing brand colour. Retain conventional status colours only where functionally necessary for validation, errors or warnings.

## 3. Colour balance and design character

The site should feel premium, calm, elegant and distinctive — not overly bright, childish, overly pink or crowded.

Use this approximate visual balance:
- Cream and white: 50–60% — breathing room, page backgrounds and content surfaces.
- Deep plum: 20–25% — brand identity, navigation, headings and primary actions.
- Lavender and mauve: 12–18% — cards, secondary surfaces, selected states and supporting accents.
- Champagne and gold: 5–8% — refined premium details and restrained highlights.

These are visual guidelines, not rigid calculations. Avoid large gold blocks or using every accent colour in every component.

## 4. Application-wide colour mapping

Audit the existing application and update its current theme tokens, CSS variables and component colour classes consistently.

Apply the palette to existing elements wherever they currently use the old brand colours:

### Global shell
- Site background, header, navigation, mobile navigation and footer.
- Announcement bars, search overlays, menus and existing logo-area backgrounds.

### Typography
- Main and section headings, body text, secondary text, links and hover states.
- Use deep plum for strong headings on light backgrounds.
- Use white or cream text on deep plum backgrounds.
- Maintain sufficient contrast.

### Buttons and controls
- Primary buttons: deep plum with white text.
- Primary hover/focus: clearly visible, slightly lighter or darker plum.
- Secondary buttons: lavender/mauve with readable plum text.
- Subtle actions: cream/white with plum text and restrained borders.
- Inputs, selects, checkboxes and focus rings: coordinated cream, lavender and plum.
- Gold should remain a small premium accent.

Do not change labels, sizes, placement, click behaviour or actions.

### Cards and product presentation
- Product cards, category cards, featured sections and product detail surfaces.
- Price/availability labels, wishlist controls, badges and image frames.
- Use cream/white for primary card surfaces and soft mauve/lavender sparingly.
- Product photographs must remain untouched: no tinting, recolouring, filtering or cropping changes.

### Customer journeys
- Shop and category pages, product details, search/filter UI, cart and order summary.
- WhatsApp handoff buttons, empty states and success states.
- Preserve all existing commerce behaviour. Do not introduce teal as a new brand colour.

### Designing Services
Apply the same brand system to existing service cards, portfolio/gallery surfaces, enquiry forms and detail pages. Do not recolour uploaded portfolio artwork.

### Admin
Apply the palette to the existing admin login, sidebar, dashboard, tables, forms, buttons, badges, media library and settings. Preserve usability, status clarity, permissions, authentication, data and workflows.

## 5. Visual direction from the reference

Use the attached reference image as guidance for the overall atmosphere:
- Deep plum is the anchor colour.
- Lavender and mauve provide the soft feminine character.
- Cream and white create breathing room.
- Champagne and gold provide a refined premium finish.
- Use gradients only where the existing design already supports them.
- Keep product photography clean and prominent.
- Make mobile and desktop feel like one coherent brand.
- Use one shared brand system across Amity, Sparkle, SHEIN Kitchenware and Designing Services. Do not create separate unrelated palettes for each category.

## 6. Strict scope restrictions — do not change these

This is not a redesign or feature-development batch.

**Do not change:**
- Page layouts, section order or component hierarchy.
- Header structure, navigation items or navigation behaviour.
- Typography family, font sizes, weights or line heights.
- Spacing, padding, margins, gaps, widths, heights or breakpoints.
- Border radii, shadows or component geometry.
- Product images, image crops, image order or image quality.
- Product names, descriptions, prices, categories or store content.
- Product showcase marquee behaviour or ordering.
- Search, filters, sorting, cart or WhatsApp message construction/handoff.
- Design service enquiry behaviour.
- Admin functionality, permissions, authentication or sessions.
- Database schema, database provider, data, API routes or server actions.
- SEO metadata, sitemap or URL structure.
- Dependencies or framework versions.

Do not add new components unless a minimal colour-token adjustment genuinely requires it. Prefer updating the existing theme and styling system. Do not fix unrelated bugs or refactor components in this batch.

## 7. Implementation approach

### Step 1 — Audit
Inspect global CSS, Tailwind theme configuration, design tokens, shared buttons/cards/inputs/badges, header/footer/navigation, storefront and admin styles, and hardcoded or inline colours.

Identify the current source of truth. Do not blindly replace every colour string: some values may be functional status colours or image treatments.

### Step 2 — Centralise tokens
Use the project's existing styling conventions. If CSS variables already exist, update them instead of scattering new hex values.

Map semantic tokens for:
- Background and foreground.
- Surface/card.
- Primary and primary foreground.
- Secondary and secondary foreground.
- Accent and accent foreground.
- Muted and muted foreground.
- Border, input and focus ring.
- Success, warning and error states.

Avoid adding an unnecessary theming framework.

### Step 3 — Apply consistently
Update existing components and pages to use the new tokens. Remove obsolete brand colours only where they belong to the old theme. Preserve functional status colours and third-party brand conventions where appropriate.

### Step 4 — Check contrast and states
Check text readability, button contrast, hover/focus, disabled/selected states, validation states, status badges and mobile navigation. Do not sacrifice accessibility for visual similarity.

### Step 5 — Review the whole application
Review the actual application at desktop and mobile sizes. The palette must be consistent across the complete site, not just the homepage.

## 8. Quality assurance

Run the project's existing:
- TypeScript validation.
- Automated tests.
- Production build.

Perform visual regression review of:
- Homepage.
- Shop.
- Amity category.
- Sparkle category.
- SHEIN Kitchenware category.
- Designing Services.
- Product detail.
- Search.
- Cart.
- Admin login.
- Admin dashboard.
- Admin product management.
- Admin media library.
- Admin settings.

Check representative widths: 320px, 390px, 768px, 1366px and 1440px.

Confirm:
- No horizontal overflow.
- No unreadable text or invisible controls.
- No product images were altered.
- No component moved or changed size because of this task.
- All existing interactions still work.

If possible, compare before/after screenshots to confirm only colour styling changed.

## 9. Git discipline

Before committing:
1. Inspect `git status`.
2. Review the full diff.
3. Confirm changes are limited to theme tokens and colour-related styling.
4. Confirm no content, data, images, functionality or unrelated configuration changed.
5. Run required checks and report changed files.

Do not push or deploy unless the owner explicitly includes that action in this batch.

## 10. Required completion report

Return:
- **A. Colour system:** final tokens and hex values.
- **B. Files changed:** each file and reason.
- **C. Application coverage:** updated storefront and admin pages/components.
- **D. Scope confirmation:** confirm functionality, layout, typography, spacing, content, images, routes, APIs, database and business logic were not intentionally changed.
- **E. QA:** actual TypeScript, test, build and visual-check results.
- **F. Screenshots:** before/after homepage, product page, cart and admin dashboard on desktop/mobile, if supported.
- **G. Outstanding issues:** remaining inconsistencies or accessibility concerns.

---

## FINAL RULE

**This batch changes colours only.**

The finished application must retain the same structure, content, layout, responsive behaviour and functionality. Only its colour identity changes to the approved deep plum, lavender, mauve, cream, champagne and gold palette.

If a requested visual change would require altering layout, typography, spacing, component geometry or functionality, do not make that change in this batch. Report it separately for approval.
