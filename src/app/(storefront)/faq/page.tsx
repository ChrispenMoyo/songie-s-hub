import type { Metadata } from "next";
import Link from "next/link";
import { getStoreSettings } from "@/lib/server/settings";
import { Section } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "How ordering works at Songie's Hub, WhatsApp ordering, custom design enquiries, and product availability questions.",
  alternates: { canonical: "/faq" },
};

const FAQS = [
  {
    q: "How do I place an order?",
    a: "Browse the shop and add products to your order list, then open your list and tap “Send order on WhatsApp”. Your order opens as a ready-written message — send it and we will confirm availability, totals and next steps in the chat.",
  },
  {
    q: "Do I pay on the website?",
    a: "No. This site is an order builder, not a checkout. Nothing is charged here. Payment is arranged directly with us in the WhatsApp conversation, where we confirm what is available and agree how you would like to pay.",
  },
  {
    q: "Why do some products say “Contact for price” or “To confirm”?",
    a: "Some items are priced individually (depending on size, variant or current stock). Rather than showing a number that might be wrong, we confirm the exact price with you on WhatsApp.",
  },
  {
    q: "Is everything listed actually in stock?",
    a: "We keep availability labels as accurate as we can, but stock changes quickly. Your order is only confirmed once we have checked it in the WhatsApp conversation.",
  },
  {
    q: "How do custom designs work?",
    a: "Open Designing Services, pick the type of design you need, and fill in the short brief. It arrives in WhatsApp as a structured message, and we take it from there — discussing ideas, quoting, and confirming timing with you.",
  },
  {
    q: "What are SHEIN Kitchenware items?",
    a: "These are kitchenware and kitchen accessories that we source through SHEIN for you. SHEIN is a trademark of its respective owner; Songie's Hub is an independent reseller and is not affiliated with SHEIN.",
  },
  {
    q: "Can I ask a question before ordering?",
    a: "Please do! Use the WhatsApp button on any page, or the “Ask about this on WhatsApp” link on a product. Real questions get real answers.",
  },
  {
    q: "Where do you deliver?",
    a: "Tell us your area when you send your order and we will confirm the options in the chat.",
  },
];

export default async function FaqPage() {
  const settings = await getStoreSettings();
  return (
    <Section labelledBy="faq-heading">
      <div className="mx-auto max-w-2xl">
        <h1 id="faq-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
          Frequently asked questions
        </h1>
        <div className="mt-6 divide-y divide-border rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card)">
          {FAQS.map((faq, index) => (
            <details key={index} className="group px-5 py-4" {...(index === 0 ? { open: true } : {})}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
                {faq.q}
                <span className="text-muted transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-text">{faq.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-sm text-text-muted">
          Something else on your mind?{" "}
          <Link href="/contact" className="font-semibold text-primary hover:underline">
            Contact us
          </Link>{" "}
          or message {settings.whatsappNumber} on WhatsApp.
        </p>
      </div>
    </Section>
  );
}
