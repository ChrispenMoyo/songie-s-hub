import { whatsappUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

/**
 * Global floating contact. Sits clear of content, of the sticky header and,
 * on mobile, of the fixed bottom navigation pill (raised above it below
 * `md`, back to the base offset once the bar is hidden).
 */
export function FloatingWhatsApp({ number }: { number: string }) {
  const href = whatsappUrl(number, "Hello Songie's Hub! I have a question.");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-[calc(6.75rem+env(safe-area-inset-bottom,0px))] right-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-[#1fa855] px-4 text-white shadow-(--shadow-lift) transition hover:bg-[#178a44] focus-visible:outline-2 focus-visible:outline-offset-2 md:bottom-6 md:right-6"
    >
      <WhatsAppIcon size={24} />
      <span className="hidden text-sm font-bold sm:inline">Chat with us</span>
    </a>
  );
}
