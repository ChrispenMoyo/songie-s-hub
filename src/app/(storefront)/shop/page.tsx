import type { Metadata } from "next";
import { ProductBrowser, type BrowserParams } from "@/components/product-browser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop all products",
  description:
    "Browse the full Songie's Hub catalogue: Amity perfumes and beauty, Sparkle household cleaning, and SHEIN-sourced kitchenware.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<BrowserParams>;
}) {
  const params = await searchParams;
  return (
    <>
      <div className="border-b border-border bg-surface-muted">
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 pt-8 sm:px-6 md:pt-10">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            Shop all products
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-text-muted">
            The full catalogue across every range. Filter it down, add what you like to your order,
            and send it to us on WhatsApp.
          </p>
        </div>
      </div>
      <ProductBrowser params={params} basePath="/shop" />
    </>
  );
}
