import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/server/settings";
import { Section } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Songie's Hub handles the information you share when browsing and ordering.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const settings = await getStoreSettings();
  return (
    <Section labelledBy="privacy-heading">
      <div className="mx-auto max-w-2xl">
        <h1 id="privacy-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
          Privacy policy
        </h1>
        <div className="mt-6 space-y-5 leading-relaxed text-text">
          <p>
            {settings.storeName} keeps things simple, including your privacy. This page explains what
            the website stores and what happens to the details you share when ordering.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">What the website stores</h2>
          <p>
            Your order list (the products and quantities you add) is kept in a small cookie on your
            own device — it never leaves your browser until you choose to send the order. When you
            send an order or design enquiry, a copy of that message is kept in the shop&apos;s
            private admin area so the owner can follow up on the conversation. It is never shared
            with anyone else.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">What we ask for</h2>
          <p>
            Only what is needed to serve you: a name (optional), your delivery area (optional), and
            any notes you choose to add. Payment details are never entered on this website — any
            payment is arranged directly with the owner in the WhatsApp conversation.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">WhatsApp</h2>
          <p>
            When you send an order or enquiry, your message is handled by WhatsApp under{" "}
            <a
              href="https://www.whatsapp.com/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline"
            >
              WhatsApp&apos;s own privacy policy
            </a>
            . We only see what you send us in the chat.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Cookies</h2>
          <p>
            The site sets one functional cookie (your order list) and, separately, a sign-in cookie
            for the shop owner&apos;s admin area. There are no advertising or tracking cookies.
          </p>

          <h2 className="text-lg font-bold text-primary-strong">Your choices</h2>
          <p>
            You can clear your order list at any time by removing the items (or clearing cookies in
            your browser). If you would like details you shared deleted from the admin records,
            contact {settings.whatsappNumber} and it will be done.
          </p>
        </div>
      </div>
    </Section>
  );
}
