import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  findProductSlugRedirect,
  getProductBySlug,
  getProductById,
  relatedProducts,
} from "@/lib/server/catalogue-queries";
import { getStoreSettings } from "@/lib/server/settings";
import { addToCart } from "@/app/(storefront)/cart-actions";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { Reveal } from "@/components/reveal";
import {
  AvailabilityBadge,
  Badge,
  ButtonLink,
  Price,
  Section,
  SectionHeading,
} from "@/components/ui";
import { WhatsAppIcon } from "@/components/icons";
import { formatMoney } from "@/lib/money";
import { buildProductEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import { AVAILABILITY_LABELS } from "@/lib/catalogue/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const title = product.metaTitle ?? product.name;
  const description =
    product.metaDescription ??
    product.shortDescription ??
    `${product.name} — available at Songie's Hub. Order on WhatsApp.`;
  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title,
      description,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.imageAlt }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    const redirectedId = await findProductSlugRedirect(slug);
    const target = redirectedId !== null ? await getProductById(redirectedId) : null;
    if (target?.isActive) permanentRedirect(`/products/${target.slug}`);
    notFound();
  }

  const settings = await getStoreSettings();
  const related = await relatedProducts(product);

  // Product structured data — only when the data is complete and truthful.
  const productJsonLd =
    product.priceCents !== null && product.images.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.shortDescription ?? product.description ?? undefined,
          sku: product.sku ?? undefined,
          brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
          image: product.images.map((image) => image.url),
          offers: {
            "@type": "Offer",
            price: (product.priceCents / 100).toFixed(2),
            priceCurrency: product.currency,
            availability:
              product.availability === "in_stock"
                ? "https://schema.org/InStock"
                : product.availability === "out_of_stock"
                  ? "https://schema.org/OutOfStock"
                  : product.availability === "pre_order"
                    ? "https://schema.org/PreOrder"
                    : "https://schema.org/PreOrder",
          },
        }
      : null;

  const stockLabel =
    product.stockQuantity !== null && product.availability === "in_stock"
      ? `${product.stockQuantity} available`
      : AVAILABILITY_LABELS[product.availability];

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 md:pt-10">
        <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li><Link href="/" className="hover:text-primary-strong hover:underline">Home</Link></li>
            <li aria-hidden>/</li>
            <li>
              <Link href={`/categories/${product.categorySlug}`} className="hover:text-primary-strong hover:underline">
                {product.categoryName}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li aria-current="page" className="font-semibold text-primary-strong">{product.name}</li>
          </ol>
        </nav>

        <div className="mt-6 grid gap-10 pb-14 md:grid-cols-2 md:pb-20">
          <ProductGallery images={product.images} productName={product.name} />

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{product.categoryName}</Badge>
              <AvailabilityBadge availability={product.availability} />
              {product.brand && <Badge>{product.brand}</Badge>}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-primary-strong sm:text-3xl">
              {product.name}
            </h1>

            {product.shortDescription && (
              <p className="mt-2.5 leading-relaxed text-text-muted">{product.shortDescription}</p>
            )}

            <div className="mt-4">
              <Price
                priceCents={product.priceCents}
                compareAtPriceCents={product.compareAtPriceCents}
                currency={product.currency}
                size="lg"
              />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {product.isEnquiryOnly ? "Confirm the price with us on WhatsApp." : stockLabel}
            </p>

            {/* Purchase panel */}
            <div className="mt-6 rounded-(--radius-card) border border-border bg-surface-muted/60 p-5">
              <form action={addToCart} className="space-y-4">
                <input type="hidden" name="productId" value={product.id} />

                {product.options.map((option) =>
                  option.values.length > 1 ? (
                    <fieldset key={option.id} className="border-0 p-0">
                      <legend className="text-sm font-bold text-primary-strong">{option.name}</legend>
                      <div role="radiogroup" aria-label={option.name} className="mt-2 flex flex-wrap gap-2">
                        {option.values.map((value, index) => (
                          <label key={value.id} className="cursor-pointer">
                            <input
                              type="radio"
                              name="optionValue"
                              value={value.id}
                              defaultChecked={index === 0}
                              className="peer sr-only"
                            />
                            <span
                              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-surface px-3.5 text-sm font-semibold text-text peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
                            >
                              {value.value}
                              {value.priceDeltaCents !== 0 && product.priceCents !== null && (
                                <span className="ml-1.5 text-xs text-text-muted">
                                  {value.priceDeltaCents > 0 ? "+" : "−"}
                                  {formatMoney(Math.abs(value.priceDeltaCents), product.currency)}
                                </span>
                              )}
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ) : (
                    /* Single-value option: a spec line, still counted in the price/enquiry */
                    option.values.map((value) => (
                      <input key={value.id} type="hidden" name="optionValue" value={value.id} />
                    ))
                  ),
                )}

                <div className="flex flex-wrap items-end gap-4">
                  <div>
                    <label htmlFor="quantity" className="block text-sm font-bold text-primary-strong">
                      Quantity
                    </label>
                    <input
                      id="quantity"
                      name="quantity"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={99}
                      defaultValue={1}
                      required
                      className="mt-1.5 w-24 rounded-lg border border-border bg-surface px-3 py-2.5 text-center font-semibold hover:border-muted focus:border-primary focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-semibold text-white transition hover:bg-primary-strong"
                  >
                    Add to order
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-text-muted">
                  No payment here — your order list is sent to us on WhatsApp and confirmed in chat.
                </p>
              </form>

              {/* WhatsApp enquiry with the product name prefilled; options chosen above are
                  picked up by the enquiry action when the customer uses the cart, so this
                  button keeps a simple, reliable product-level message. */}
              <div className="mt-4 border-t border-border pt-4">
                <a
                  href={whatsappUrl(
                    settings.whatsappNumber,
                    buildProductEnquiryMessage({
                      name: product.name,
                      quantity: 1,
                      lineTotalText:
                        product.priceCents === null ? null : formatMoney(product.priceCents, product.currency),
                    }),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#1fa855]/40 bg-[#1fa855]/10 px-4 font-semibold text-[#157347] transition hover:bg-[#1fa855]/20"
                >
                  <WhatsAppIcon size={18} /> Ask about this on WhatsApp
                </a>
              </div>
            </div>

            {product.description && (
              <div className="mt-8">
                <h2 className="text-lg font-bold text-primary-strong">Description</h2>
                <div className="mt-2 whitespace-pre-line leading-relaxed text-text">
                  {product.description}
                </div>
              </div>
            )}

            {(product.sku || product.subcategoryName) && (
              <dl className="mt-6 space-y-1.5 text-sm text-text-muted">
                {product.sku && (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-text">SKU:</dt>
                    <dd>{product.sku}</dd>
                  </div>
                )}
                {product.subcategoryName && (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-text">Range:</dt>
                    <dd>{product.subcategoryName}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </div>
      </div>

      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      )}

      {related.length > 0 && (
        <Section tone="muted" labelledBy="related-products">
          <SectionHeading id="related-products" title="More from this category" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item, index) => (
              <Reveal key={item.id} delayMs={index * 60}>
                <ProductCard product={item} />
              </Reveal>
            ))}
          </div>
          <div className="mt-6">
            <ButtonLink href={`/categories/${product.categorySlug}`} variant="outline" size="sm">
              View all {product.categoryName}
            </ButtonLink>
          </div>
        </Section>
      )}
    </>
  );
}
