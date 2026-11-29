import Link from "next/link";
import type { StoreSettings } from "@/lib/settings/schemas";
import { humaniseNumber, telHref } from "@/lib/whatsapp";
import { FacebookIcon, InstagramIcon, MailIcon, WhatsAppIcon } from "./icons";

export function StoreFooter({ settings }: { settings: StoreSettings }) {
  return (
    <footer className="border-t border-border bg-surface-muted">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 md:py-16">
        <div className="md:col-span-2">
          <p className="text-lg font-extrabold tracking-tight text-primary-strong">{settings.storeName}</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-text-muted">
            {settings.shortDescription ||
              "Everyday essentials and custom design in one place: perfumes and beauty, household cleaning, kitchenware, and graphic design services."}
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            <li>
              <a
                href={telHref(settings.whatsappNumber)}
                className="inline-flex items-center gap-2 font-semibold text-primary-strong hover:underline"
              >
                <WhatsAppIcon size={17} /> {humaniseNumber(settings.whatsappNumber)}
              </a>
            </li>
            {settings.contactEmail && (
              <li>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="inline-flex items-center gap-2 text-text-muted hover:text-primary-strong"
                >
                  <MailIcon size={17} /> {settings.contactEmail}
                </a>
              </li>
            )}
          </ul>
          <div className="mt-4 flex gap-2">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                aria-label="Instagram"
                rel="noopener noreferrer"
                target="_blank"
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-text-muted hover:bg-primary-soft/60 hover:text-primary-strong"
              >
                <InstagramIcon />
              </a>
            )}
            {settings.facebookUrl && (
              <a
                href={settings.facebookUrl}
                aria-label="Facebook"
                rel="noopener noreferrer"
                target="_blank"
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-text-muted hover:bg-primary-soft/60 hover:text-primary-strong"
              >
                <FacebookIcon />
              </a>
            )}
          </div>
        </div>

        <nav aria-label="Shop">
          <p className="text-sm font-bold text-primary-strong">Shop</p>
          <ul className="mt-3 space-y-2 text-sm text-text-muted">
            <li><Link href="/shop" className="hover:text-primary-strong hover:underline">All products</Link></li>
            <li><Link href="/categories/amity" className="hover:text-primary-strong hover:underline">Amity Products</Link></li>
            <li><Link href="/categories/sparkle" className="hover:text-primary-strong hover:underline">Sparkle Products</Link></li>
            <li><Link href="/categories/shein-kitchenware" className="hover:text-primary-strong hover:underline">SHEIN Kitchenware</Link></li>
            <li><Link href="/design-services" className="hover:text-primary-strong hover:underline">Designing Services</Link></li>
          </ul>
        </nav>

        <nav aria-label="Help and information">
          <p className="text-sm font-bold text-primary-strong">Help</p>
          <ul className="mt-3 space-y-2 text-sm text-text-muted">
            <li><Link href="/about" className="hover:text-primary-strong hover:underline">About us</Link></li>
            <li><Link href="/contact" className="hover:text-primary-strong hover:underline">Contact &amp; ordering</Link></li>
            <li><Link href="/faq" className="hover:text-primary-strong hover:underline">FAQ</Link></li>
            <li><Link href="/privacy" className="hover:text-primary-strong hover:underline">Privacy policy</Link></li>
            <li><Link href="/terms" className="hover:text-primary-strong hover:underline">Terms &amp; conditions</Link></li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-text-muted sm:px-6">
          © {new Date().getFullYear()} {settings.storeName}. Orders are placed through WhatsApp and confirmed
          by the seller in chat.
        </p>
      </div>
    </footer>
  );
}
