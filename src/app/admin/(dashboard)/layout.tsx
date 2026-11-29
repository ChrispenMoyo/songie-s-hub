import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { logoutAction } from "@/app/admin/actions";
import { STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/services", label: "Design services" },
  { href: "/admin/orders", label: "Orders & enquiries" },
  { href: "/admin/media", label: "Media library" },
  { href: "/admin/settings", label: "Store settings" },
];

/**
 * Guarded admin shell. Every page inside this group is protected by the
 * `requireAdmin()` check here AND by per-action guards in server actions.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="min-h-dvh bg-surface-muted">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      <div className="mx-auto flex w-full max-w-7xl flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="shrink-0 border-b border-border bg-surface lg:min-h-dvh lg:w-60 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2 px-4 py-4 lg:block">
            <div>
              <p className="font-extrabold tracking-tight text-primary-strong">{STORE_NAME}</p>
              <p className="text-xs text-text-muted">Admin</p>
            </div>
            <form action={logoutAction} className="lg:mt-4">
              <button
                type="submit"
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-muted hover:border-muted hover:text-text"
              >
                Sign out
              </button>
            </form>
          </div>
          <nav aria-label="Admin" className="px-2 pb-3 lg:pb-6">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {NAV.map((item) => (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    className="block whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-semibold text-text hover:bg-primary-soft/60 hover:text-primary-strong"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden border-t border-border px-4 py-4 lg:block">
            <p className="text-xs text-text-muted">
              Signed in as
              <br />
              <span className="font-semibold text-text">{user.name}</span>
              <br />
              {user.email}
            </p>
            <Link href="/" className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
              View storefront →
            </Link>
          </div>
        </aside>

        <main id="admin-main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
