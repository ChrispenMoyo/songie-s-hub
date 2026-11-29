import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/server/settings";
import { Section } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & conditions",
  description: "The simple terms that apply when you order from Songie's Hub.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const settings = await getStoreSettings();
  return (
    <Section labelledBy="terms-heading">
      <div className="mx-auto max-w-2xl">
        <h1 id="terms-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
          Terms &amp; conditions
        </h1>
        <div className="mt-6 space-y-5 leading-relaxed text-text">
          <h2 className="text-lg font-bold text-primary-strong">Orders</h2>
          <p>
            An order you send through WhatsApp is a request, not a binding contract. It becomes an
            agreement only when we confirm it in the chat — including availability, the final
            prices, and any delivery arrangements.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Prices</h2>
          <p>
            Prices shown on the site are provided by the owner and may change without notice. Where
            a price is not yet set, the product is marked “Contact for price” and the price is
            agreed in the WhatsApp conversation before you commit to anything.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Payments</h2>
          <p>
            No payment is taken on this website. Payment methods and terms are agreed directly with
            the owner in the WhatsApp conversation when your order is confirmed.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Custom design work</h2>
          <p>
            Design enquiries are quotes, not confirmed bookings. The scope, price and timing of any
            design work are agreed with you in the conversation before work begins.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Product information</h2>
          <p>
            We describe products as carefully as we can. Sourced items (such as kitchenware sourced
            through SHEIN) are described honestly as reseller items — Songie&apos;s Hub is not
            affiliated with SHEIN or any other brand it sources from.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Contact</h2>
          <p>
            Questions about these terms? Message {settings.whatsappNumber} on WhatsApp or use the{" "}
            <a href="/contact" className="font-semibold text-primary hover:underline">contact page</a>.
          </p>
        </div>
      </div>
    </Section>
  );
}
