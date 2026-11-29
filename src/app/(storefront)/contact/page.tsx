import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/server/settings";
import { ButtonLink, Section } from "@/components/ui";
import { MailIcon, WhatsAppIcon } from "@/components/icons";
import { humaniseNumber, telHref, whatsappUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact & ordering",
  description:
    "Get in touch with Songie's Hub on WhatsApp for orders, product questions and custom design requests.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const settings = await getStoreSettings();
  const wa = settings.whatsappNumber;

  return (
    <Section labelledBy="contact-heading">
      <div className="mx-auto max-w-2xl">
        <h1 id="contact-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
          Contact &amp; ordering
        </h1>
        <p className="mt-4 leading-relaxed text-text">
          WhatsApp is the fastest way to reach us — for orders, questions about any product, or a
          custom design brief. Messages are answered personally.
        </p>

        <div className="mt-8 space-y-4">
          <a
            href={whatsappUrl(wa, "Hello Songie's Hub! I have a question.")}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-4 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#1fa855]/10 text-[#178a44]">
              <WhatsAppIcon size={24} />
            </span>
            <span>
              <span className="block font-bold text-primary-strong">WhatsApp: {humaniseNumber(wa)}</span>
              <span className="block text-sm text-text-muted">Orders, questions &amp; design enquiries</span>
            </span>
          </a>

          <a
            href={telHref(wa)}
            className="flex items-center gap-4 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
              <WhatsAppIcon size={22} />
            </span>
            <span>
              <span className="block font-bold text-primary-strong">Call or SMS: {humaniseNumber(wa)}</span>
              <span className="block text-sm text-text-muted">If you prefer not to use WhatsApp</span>
            </span>
          </a>

          {settings.contactEmail && (
            <a
              href={`mailto:${settings.contactEmail}`}
              className="flex items-center gap-4 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                <MailIcon size={22} />
              </span>
              <span>
                <span className="block font-bold text-primary-strong">{settings.contactEmail}</span>
                <span className="block text-sm text-text-muted">Email — replies may take longer</span>
              </span>
            </a>
          )}
        </div>

        <div className="mt-10 rounded-xl border border-primary/15 bg-primary-soft/40 p-5">
          <h2 className="font-bold text-primary-strong">How an order works</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-text">
            <li>Add products to your order list while browsing the shop.</li>
            <li>Open your list, check it, and tap “Send order on WhatsApp”.</li>
            <li>We confirm availability, totals and next steps in the chat.</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href="/shop" size="sm">Browse the shop</ButtonLink>
            <ButtonLink href="/faq" variant="outline" size="sm">Read the FAQ</ButtonLink>
          </div>
        </div>
      </div>
    </Section>
  );
}
