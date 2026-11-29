import Link from "next/link";
import { ProductCardView } from "@/lib/catalogue/types";
import { quickAddToCart } from "@/app/(storefront)/cart-actions";
import { AvailabilityBadge, Price, ProductImage } from "./ui";
import { CartIcon } from "./icons";

/**
 * The one card layout used everywhere products appear. Quick-add posts to
 * a server action; if the product needs options, the action routes the
 * shopper to the product page instead of adding blind.
 */
export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardView;
  priority?: boolean;
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)">
      <Link
        href={`/products/${product.slug}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-label={product.name}
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.imageAlt}
          priority={priority}
          className="aspect-square transition duration-500 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-text-muted">
          {product.categoryName}
        </p>
        <h3 className="text-[0.95rem] font-semibold leading-snug text-text">
          <Link href={`/products/${product.slug}`} className="hover:text-primary-strong hover:underline">
            {product.name}
          </Link>
        </h3>
        {product.shortDescription && (
          <p className="line-clamp-2 text-sm text-text-muted">{product.shortDescription}</p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1.5">
          <Price
            priceCents={product.priceCents}
            compareAtPriceCents={product.compareAtPriceCents}
            currency={product.currency}
          />
          <AvailabilityBadge availability={product.availability} />
        </div>

        <form action={quickAddToCart} className="pt-1.5">
          <input type="hidden" name="productId" value={product.id} />
          <button
            type="submit"
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary-soft px-3 text-sm font-bold text-primary-strong transition hover:bg-primary-soft-hover focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <CartIcon size={16} />
            {product.isEnquiryOnly ? "Ask about this" : "Add to order"}
          </button>
        </form>
      </div>
    </article>
  );
}
