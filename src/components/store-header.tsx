import Link from "next/link";
import { CartIcon, SearchIcon } from "./icons";
import { PRIMARY_NAVIGATION } from "./navigation";
import type { StoreSettings } from "@/lib/settings/schemas";

export function StoreHeader({
  settings,
  cartCount,
}: {
  settings: StoreSettings;
  cartCount: number;
}) {
  const storeName = settings.storeName;

  return (
    // display:contents removes the header's own box, so the sticky navbar's
    // stick range spans the whole page wrapper instead of ending at the
    // (short) header — the bar stays pinned while the content scrolls.
    <header className="contents">
      {settings.announcement.enabled && settings.announcement.text !== "" && (
        <p className="bg-primary px-4 py-2 text-center text-sm font-medium text-white">
          {settings.announcement.text}
        </p>
      )}

      <div className="sticky top-0 z-50 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
          {/* Wordmark — swap for the logo image in settings when supplied */}
          <Link href="/" className="mr-2 flex items-baseline rounded-md py-1" aria-label={`${storeName} home`}>
            <span className="text-lg font-extrabold tracking-tight text-primary-strong">
              {storeName.split("'")[0]}
            </span>
            <span className="text-lg font-light tracking-tight text-primary">
              &apos;s Hub
            </span>
          </Link>

          {/* Desktop navigation shares its destinations with the mobile
              bottom bar (components/navigation.ts). Home lives in the
              wordmark link, so no separate Home item is needed. On smaller
              screens the fixed bottom bar is the primary navigation instead.
              Icons add width, so the md range uses tighter paddings/type. */}
          <nav aria-label="Main" className="ml-2 hidden flex-1 items-center gap-0.5 md:flex">
            {PRIMARY_NAVIGATION.map(({ key, href, label, icon: Icon }) => (
              <Link
                key={key}
                href={href}
                className="flex items-center gap-1 rounded-lg px-1.5 py-2 text-[0.85rem] font-semibold text-text hover:bg-primary-soft/60 hover:text-primary-strong lg:gap-1.5 lg:px-3 lg:text-[0.92rem]"
              >
                <Icon size={15} aria-hidden className="shrink-0 text-primary/75" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/search"
              aria-label="Search products"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-primary-strong hover:bg-primary-soft/60"
            >
              <SearchIcon size={21} />
            </Link>
            <Link
              href="/cart"
              aria-label={`Order list, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-primary-strong hover:bg-primary-soft/60"
            >
              <CartIcon size={21} />
              {cartCount > 0 && (
                <span
                  aria-hidden
                  className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.68rem] font-bold text-white"
                >
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
