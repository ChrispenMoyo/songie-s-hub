import type { Metadata } from "next";
import { getStoreSettings } from "@/lib/server/settings";
import { Section } from "@/components/ui";
import { STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About us",
  description:
    "Songie's Hub brings perfumes and beauty, household cleaning, kitchenware and custom design services together in one friendly online shop.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const settings = await getStoreSettings();
  return (
    <Section labelledBy="about-heading" className="max-w-none">
      <div className="mx-auto max-w-2xl">
        <h1 id="about-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
          About {settings.storeName}
        </h1>
        <div className="mt-6 space-y-5 leading-relaxed text-text">
          <p>
            {settings.storeName} is a small business with a simple idea: the things you shop for
            most — and the custom touches that make moments special — should be easy to find in one
            friendly place.
          </p>
          <p>
            That is why the shop brings four ranges together. <strong>Amity Products</strong> covers
            perfumes, fragrances and beauty. <strong>Sparkle Products</strong> keeps your home fresh
            with detergents and cleaning supplies. <strong>SHEIN Kitchenware</strong> adds useful,
            well-priced kitchen finds sourced from SHEIN. And{" "}
            <strong>Designing Services</strong> turns your ideas into posters, invitations, wedding
            cards and flyers.
          </p>
          <p>
            We keep things personal: you browse at your own pace, build an order, and finish with a
            real conversation on WhatsApp where every question gets answered by a person.
          </p>
          {settings.shortDescription && (
            <p className="rounded-xl border border-border bg-surface-muted p-4 text-sm text-text-muted">
              {settings.shortDescription}
            </p>
          )}
          <p className="text-sm text-text-muted">
            Note: SHEIN is a trademark of its respective owner. {STORE_NAME} is an independent
            reseller of items sourced through SHEIN and is not affiliated with SHEIN.
          </p>
        </div>
      </div>
    </Section>
  );
}
