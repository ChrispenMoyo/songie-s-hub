# Songie's Hub --- Mobile Bottom Navigation & Responsive Navigation Update

## 1. Objective

Implement a focused navigation redesign for **Songie's Hub**, with
special attention to mobile screens.

The mobile side drawer must be removed and its five category
destinations moved into a persistent bottom navigation bar. The new bar
should take visual direction from the supplied Netflix mobile navigation
screenshot: a dark, rounded, pill-shaped surface; five evenly
distributed destinations; an icon above a short label; and a clearly
visible active state.

This is a **navigation and responsive-layout change only**. Preserve the
existing storefront, product catalogue, search, cart, category
behaviour, URLs, and all other business logic.

## 2. Non-negotiable requirements

1.  Remove the mobile side drawer and the mobile control that opens it,
    provided that control exists solely to open that drawer.
2.  Add a new bottom navigation bar that is visible on mobile screens
    only.
3.  The five bottom navigation items must appear in this exact order:
    1.  **Amity**
    2.  **Sparkle**
    3.  **Shop**
    4.  **Kitchenware**
    5.  **Designing**
4.  Each item must have an appropriate icon, with the icon above its
    label.
5.  Use the **same icon choices** for these five destinations in the
    desktop/web navigation. Do not create a second set of category icons
    for desktop.
6.  Keep the existing top navbar. Do not redesign, replace, or relocate
    it.
7.  The top navbar must continue to show:
    -   **SONGIE'S HUB** at the top-left, linking to the home page.
    -   The **cart icon** on the right.
    -   The **search icon** on the right.
8.  The bottom bar must not obscure page content, product controls, the
    cart, checkout/order actions, or other interactive elements.
9.  Do not change category content, category destinations, product data,
    cart behaviour, search behaviour, checkout/order handoff,
    authentication, admin functionality, or unrelated styling.

## 3. Reference screenshot and visual direction

Use the attached screenshot as a visual reference for the **bottom
navigation treatment**, not as a source for the site's colours or
branding.

Reference characteristics to reproduce appropriately: - One horizontal
navigation surface spanning most of the available screen width. -
Rounded capsule/pill silhouette. - Dark, subtly differentiated surface
with a restrained border or shadow. - Five evenly spaced navigation
items. - Icons centred above labels. - Muted inactive items and a
brighter active item. - A soft rounded background/highlight behind the
active destination. - Consistent vertical alignment and generous touch
targets.

Adapt the proportions to Songie's Hub. Do not copy Netflix branding,
labels, icons, or colours. Use the site's existing design tokens and
colour palette wherever possible. The new navigation should feel native
to Songie's Hub rather than like a pasted-in third-party component.

## 4. Navigation information architecture

Use one shared definition for the five category destinations. Inspect
the existing project first and map each item to the correct current
route, category slug, or navigation action. **Do not invent new URLs or
change existing route conventions.**

  ------------------------------------------------------------------------
                  Order Label            Suggested Lucide Intended
                                         icon             destination
  --------------------- ---------------- ---------------- ----------------
                      1 Amity            `flower-2`       Existing Amity
                                                          category
                                                          destination

                      2 Sparkle          `sparkles`       Existing Sparkle
                                                          category
                                                          destination

                      3 Shop             `shopping-bag`   Existing main
                                                          Shop /
                                                          all-products
                                                          destination

                      4 Kitchenware      `cooking-pot`    Existing
                                                          Kitchenware
                                                          category
                                                          destination

                      5 Designing        `palette`        Existing
                                                          Designing
                                                          category
                                                          destination
  ------------------------------------------------------------------------

### Icon requirements

-   Use the project's existing icon library and conventions. If the
    project uses Lucide, use the icon names above where supported.
-   Verify that each icon import exists in the installed icon-library
    version. If an exact icon is unavailable, select the closest
    semantically appropriate icon from the same library.
-   Use the exact same icon component and icon mapping for a destination
    in both mobile and desktop navigation.
-   Do not use emoji, text glyphs, or unrelated decorative icons as
    substitutes.
-   Keep icon stroke weight, visual size, and alignment consistent
    across all five items.
-   Icons must be recognisable at small mobile sizes. Avoid overly
    detailed icons.

## 5. Mobile navigation specification

### Visibility and placement

-   Show the bottom navigation only at the project's established mobile
    breakpoint.
-   Hide it at tablet/desktop widths where the normal web navigation is
    used.
-   Position it fixed to the bottom of the viewport, horizontally
    centred.
-   Respect device safe-area insets, especially on iPhones and devices
    with gesture navigation.
-   Use a small, consistent horizontal page gutter. The bar should fit
    within the viewport without causing horizontal scrolling.
-   Keep it above page content with an intentional stacking level, but
    below dialogs, drawers that are still required elsewhere, popovers,
    and other higher-priority overlays.
-   Do not cover or interfere with the system gesture area.

### Layout

-   Display exactly five items in one row.
-   Use equal-width item slots (`flex: 1` or an equivalent five-column
    grid).
-   Keep every label on one line. Use a compact font size and adjust
    spacing rather than allowing labels to wrap.
-   Use the same icon size for all five items.
-   Centre each icon and label within its slot.
-   The label must sit directly below its icon.
-   Use consistent gaps and padding so that all five items appear
    balanced.
-   The longer labels **Kitchenware** and **Designing** must fit at the
    target mobile width. If necessary, reduce label font size slightly
    for the entire bar; do not give individual labels visibly
    inconsistent typography.
-   Do not horizontally scroll the navigation. All five destinations
    must be visible at once.

### Starting sizing guidance

Treat these as initial design targets, then validate against the actual
app and narrow mobile widths:

-   Bar height: approximately **72--82 px**, excluding the device
    safe-area inset.
-   Icon size: approximately **22--25 px**.
-   Label size: approximately **11--12 px**, medium/semibold weight.
-   Item touch target: at least **44 × 44 px**.
-   Horizontal outer gutter: approximately **10--16 px**.
-   Capsule border radius: fully rounded / pill-shaped.
-   Keep the overall height compact enough to preserve useful screen
    space.

These values are guidance, not permission to break the existing design
system. Tune them after testing at 320 px, 360 px, 375 px, 390 px, and
430 px viewport widths.

### Active and inactive states

-   Determine the active destination from the current route/category
    state, not from a hard-coded default.
-   Active item:
    -   Use the strongest appropriate foreground colour from the
        existing theme.
    -   Apply a subtle rounded highlight behind the complete
        icon-and-label item, inspired by the reference screenshot.
    -   Ensure the active state is visually clear without becoming
        oversized.
-   Inactive items:
    -   Use a muted but accessible foreground colour.
    -   Keep labels and icons legible.
-   Provide visible keyboard focus styles where applicable.
-   Add a subtle pressed/tap feedback state.
-   Avoid excessive animation. If a transition is used, keep it short
    and respect `prefers-reduced-motion`.

### Safe-area and content clearance

-   Use `env(safe-area-inset-bottom)` where appropriate.
-   Include the safe-area inset in the bar's bottom spacing/background
    treatment so the navigation does not collide with the device gesture
    area.
-   Add sufficient bottom padding to the mobile page content so the last
    product row, footer content, and bottom-page actions can be reached
    and are not hidden behind the fixed bar.
-   Avoid adding duplicate bottom padding if the project already has a
    shared mobile content offset. Inspect and consolidate existing
    spacing.

## 6. Top navbar --- preserve exactly

The top navbar is explicitly out of scope for redesign.

Keep its current visual design, responsive behaviour, positioning, and
general sizing. Confirm that it contains:

-   **SONGIE'S HUB** on the left, linking to the home page.
-   Search icon on the right, opening the existing search experience.
-   Cart icon on the right, opening the existing cart experience.

Do not move search or cart into the new bottom navigation. Do not remove
or replace the brand/home link. Do not introduce a second mobile header.

If the current side drawer trigger is located in the top navbar, remove
only the drawer trigger and reclaim its space cleanly. Do not disturb
the brand, search, or cart controls.

## 7. Desktop and web navigation

The desktop/web version must use the **same five category icons and
labels** as the mobile bottom bar.

-   Keep the existing desktop navigation layout and behaviour unless a
    small adjustment is strictly required to accommodate the icons.
-   Add the appropriate icon next to or above each existing category
    label, consistent with the current desktop navigation layout.
-   Preserve the exact category order: Amity, Sparkle, Shop,
    Kitchenware, Designing.
-   Use the same shared navigation configuration and icon components as
    mobile.
-   Do not show the fixed bottom bar on desktop.
-   Do not change desktop header placement, cart/search actions, product
    grids, or page structure.

The purpose is visual consistency: a customer should see the same icon
representing a category on mobile and desktop.

## 8. Shared implementation approach

Before editing, inspect the repository to identify: - The current mobile
side-drawer component and its trigger. - The top navbar/header
component. - The desktop category navigation component. - Existing route
definitions and category slugs. - The installed icon library and
existing icon usage. - Existing responsive breakpoints and design
tokens. - Existing fixed/sticky elements and page bottom-padding rules.

### Single source of truth

Create or update a shared navigation configuration in the project's
established location. It should define, for each destination: - Stable
key/id. - Display label. - Existing destination URL or route. - Icon
component/reference. - Any existing active-state matching information
required by the router.

Both mobile and desktop navigation must consume this shared
configuration. Avoid duplicating arrays or independently assigning icons
in separate components.

### Component structure

Follow existing project conventions, but aim for a clean separation such
as: - Shared category navigation configuration. - Mobile bottom
navigation component. - Existing desktop navigation updated to consume
the shared configuration. - Existing top navbar left functionally
intact.

Do not introduce a new navigation framework or a large dependency for
this change.

### Routing and accessibility

-   Use the project's existing client-side navigation mechanism (for
    example, its existing Next.js `Link` usage).
-   Each destination must be a semantic link if it navigates to a route.
-   Use an accessible name for every icon-only control in the top
    navbar.
-   Mark the active destination with `aria-current="page"` when
    appropriate.
-   Decorative icons should be hidden from assistive technology; the
    visible text label should provide the destination name.
-   Ensure the navigation can be reached and operated with a keyboard.
-   Do not make a clickable non-semantic `div` when a link or button is
    appropriate.

## 9. Scope protection --- do not change

This task is limited to navigation presentation and responsive layout.

Do **not**: - Change the brand identity, logo, typography system, or
global colour palette. - Redesign the top navbar. - Change product
cards, product images, product data, category descriptions, or homepage
sections. - Change search implementation, search indexing, or search
results. - Change cart state, cart persistence, pricing, order building,
WhatsApp handoff, or checkout/order logic. - Change admin routes,
authentication, sessions, permissions, or database schema. - Change API
routes, server actions, product/category models, or business logic. -
Add new category pages if the corresponding destinations already
exist. - Remove desktop navigation. - Add a mobile bottom bar at
tablet/desktop sizes. - Add unrelated animations, visual effects, or
dependencies. - Refactor unrelated components just because they are
nearby.

If a required destination cannot be mapped to an existing route, stop
and report the missing mapping rather than inventing a route.

## 10. Responsive and visual QA

Test the implementation at these viewport widths:

  Device class                                    Width
  --------------------------------- -------------------
  Narrow mobile                                  320 px
  Common mobile                                  360 px
  Mobile                                         375 px
  Mobile                                         390 px
  Large mobile                                   430 px
  Small tablet / breakpoint check                768 px
  Desktop                             1024 px and wider

### Mobile acceptance checks

-   [ ] Side drawer is no longer available on mobile.
-   [ ] Bottom navigation is visible on mobile.
-   [ ] Exactly five items appear in this order: Amity, Sparkle, Shop,
    Kitchenware, Designing.
-   [ ] All labels remain on one line and are readable at 320 px.
-   [ ] All five items fit without horizontal scrolling or clipping.
-   [ ] Icons are correctly matched to their category.
-   [ ] Active item reflects the current route.
-   [ ] Active and inactive states are visually distinguishable.
-   [ ] The pill-shaped surface follows the supplied reference
    direction.
-   [ ] The bar respects the device safe area.
-   [ ] Page content can scroll fully behind/above the bar without being
    obscured.
-   [ ] Product cards and their actions remain usable.
-   [ ] Top navbar still shows SONGIE'S HUB, search, and cart in their
    existing positions.
-   [ ] Search and cart still perform their existing actions.

### Desktop acceptance checks

-   [ ] No fixed bottom navigation is shown.
-   [ ] Desktop category navigation remains available.
-   [ ] The same five icons are used for the corresponding categories.
-   [ ] Category order and destinations remain correct.
-   [ ] Top navbar remains unchanged.
-   [ ] No unintended layout shift or overflow is introduced.

### Functional checks

-   [ ] Every navigation item opens the correct existing destination.
-   [ ] Browser back/forward navigation updates the active item
    correctly.
-   [ ] Directly loading a category URL displays the correct active
    state.
-   [ ] Search opens the existing search experience.
-   [ ] Cart opens the existing cart experience.
-   [ ] No console errors, hydration warnings, or broken icon imports.
-   [ ] Existing tests pass.
-   [ ] Typecheck and production build pass.

## 11. Suggested implementation sequence

1.  **Audit:** Inspect the current navigation components, routes,
    breakpoints, and icon library. Record the existing category route
    mapping.
2.  **Shared config:** Establish one shared five-item configuration
    using the real existing destinations.
3.  **Mobile component:** Implement the fixed pill-shaped bottom
    navigation using the shared configuration.
4.  **Drawer removal:** Remove the mobile side drawer and its
    mobile-only trigger without affecting unrelated overlays or desktop
    navigation.
5.  **Desktop parity:** Update desktop category navigation to use the
    same shared icons and configuration.
6.  **Header verification:** Confirm the existing top navbar still
    contains the brand/home link, search, and cart.
7.  **Spacing and safe area:** Add only the necessary mobile content
    clearance and safe-area handling.
8.  **QA:** Test all listed widths, active states, route destinations,
    and existing interactions.
9.  **Regression:** Run the repository's existing lint, typecheck, test,
    and production build commands where available.
10. **Report:** Summarise changed files, route mappings, responsive
    behaviour, tests run, and any unresolved issues.

## 12. Definition of done

The task is complete only when:

-   The mobile side drawer has been replaced by the new five-item bottom
    navigation.
-   The mobile navigation matches the supplied reference's general
    visual treatment while respecting Songie's Hub branding.
-   The top navbar remains as specified.
-   Desktop and mobile use identical category icon mappings.
-   All navigation links point to the correct existing destinations.
-   No existing storefront, cart, search, or order functionality has
    regressed.
-   The layout works at the narrowest tested mobile width and on
    desktop.
-   Automated checks pass, or any pre-existing failures are clearly
    identified.

## 13. Final agent report

When finished, provide:

1.  A concise summary of the implementation.
2.  The exact files created or modified.
3.  The five final icon mappings and the existing routes they use.
4.  The breakpoint used for mobile-only navigation.
5.  Confirmation that the side drawer was removed from mobile and the
    top navbar was preserved.
6.  Viewport widths tested.
7.  Lint, typecheck, test, and build results.
8.  Any known limitations or follow-up work.

**Execution instruction:** Implement only this brief. Inspect before
editing, preserve existing behaviour, do not guess route destinations,
and do not expand the scope.
