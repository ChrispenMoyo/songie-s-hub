import { cartLineCount } from "@/lib/server/cart";
import { getStoreSettings } from "@/lib/server/settings";
import { BottomNav } from "@/components/bottom-nav";
import { FloatingWhatsApp } from "@/components/floating-whatsapp";
import { StoreFooter } from "@/components/store-footer";
import { StoreHeader } from "@/components/store-header";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const settings = await getStoreSettings();
  const cartCount = await cartLineCount();

  return (
    // Mobile: reserve room above the fixed bottom bar (its pill plus the
    // device safe-area inset) so page ends are never hidden behind it.
    <div className="flex min-h-dvh flex-col pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <StoreHeader settings={settings} cartCount={cartCount} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <StoreFooter settings={settings} />
      <BottomNav />
      <FloatingWhatsApp number={settings.whatsappNumber} />
    </div>
  );
}
