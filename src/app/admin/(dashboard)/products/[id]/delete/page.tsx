import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductById } from "@/lib/server/catalogue-queries";
import { deleteProductAction } from "@/app/admin/actions";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function DeleteProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const product = await getProductById(productId);
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-extrabold tracking-tight text-danger">Delete product</h1>
      <div className="mt-5 rounded-(--radius-card) border border-danger/30 bg-danger-soft/50 p-5">
        <p className="text-sm leading-relaxed text-text">
          You are about to permanently delete{" "}
          <strong className="text-primary-strong">{product.name}</strong>
          {product.priceCents !== null ? ` (${formatMoney(product.priceCents, product.currency)})` : ""}.
          This also removes its images, options and order history links. This cannot be undone.
        </p>
        <p className="mt-3 text-sm text-text-muted">
          If you only want the product out of sight, unpublish it instead — the record stays intact.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <form action={deleteProductAction}>
          <input type="hidden" name="id" value={product.id} />
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-danger px-5 font-semibold text-white hover:bg-danger/90"
          >
            Yes, delete permanently
          </button>
        </form>
        <Link
          href={`/admin/products/${product.id}/edit`}
          className="flex min-h-11 items-center rounded-lg border border-border px-5 text-sm font-semibold text-text hover:border-muted"
        >
          Keep it and go back
        </Link>
      </div>
    </div>
  );
}
