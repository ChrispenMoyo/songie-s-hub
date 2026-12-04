"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavigationActive, PRIMARY_NAVIGATION } from "./navigation";

/**
 * Mobile-only primary navigation: a dark, floating pill fixed above the
 * device safe-area inset with the five shared destinations (icon above
 * label, soft highlight on the active item). Hidden from `md` up, where
 * the header navigation takes over. Sits below the sticky header (z-50)
 * and dialogs, above page content.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 px-2 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)] md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between gap-1 rounded-full border border-white/10 bg-primary/95 p-1 shadow-(--shadow-lift) backdrop-blur">
        {PRIMARY_NAVIGATION.map(({ key, label, href, icon: Icon }) => {
          const active = isNavigationActive(pathname, href);
          return (
            <li key={key} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-[2rem] px-0.5 text-center transition-colors active:bg-white/15 focus-visible:outline-white ${
                  active
                    ? "bg-primary-soft text-primary-strong"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={24} aria-hidden />
                <span className="whitespace-nowrap text-[clamp(0.6rem,2.7vw,0.72rem)] font-semibold leading-none tracking-tight">
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
