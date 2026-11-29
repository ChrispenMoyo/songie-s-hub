import { whatsappUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

/**
 * Global floating contact. Sits clear of content and of any sticky bars;
 * hidden while the mobile menu is open is unnecessary — it stays beneath
 * the menu overlay (z-40 < header z-50).
 */
export function FloatingWhatsApp({ number }: { number: string }) {
  const href = whatsappUrl(number, "Hello Songie's Hub! I have a question.");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-4 right-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-[#1fa855] px-4 text-white shadow-(--shadow-lift) transition hover:bg-[#178a44] focus-visible:outline-2 focus-visible:outline-offset-2 sm:bottom-6 sm:right-6"
    >
      <WhatsAppIcon size={24} />
      <span className="hidden text-sm font-bold sm:inline">Chat with us</span>
    </a>
  );
}
