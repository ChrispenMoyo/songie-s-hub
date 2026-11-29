import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  findCategorySlugRedirect,
  getCategoryById,
  getCategoryBySlug,
  listSubcategories,
} from "@/lib/server/catalogue-queries";
import { ProductBrowser, type BrowserParams } from "@/components/product-browser";
import { CATEGORY_ICONS } from "@/components/category-icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: category.name,
    description:
      category.description?.slice(0, 200) ??
      `Browse ${category.name} at Songie's Hub and order on WhatsApp.`,
    alternates: { canonical: `/categories/${category.slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<BrowserParams>;
}) {
  const { slug } = await params;
  const browserParams = await searchParams;

  const category = await getCategoryBySlug(slug);
  if (!category) {
    // A renamed category? Send old links to the new home with a 301.
    const redirectedSlug = await findCategorySlugRedirect(slug);
    const target = redirectedSlug !== null ? await getCategoryById(redirectedSlug) : null;
    if (target?.isActive && target.kind === "products") {
      permanentRedirect(`/categories/${target.slug}`);
    }
    notFound();
  }

  const subcategories = await listSubcategories(category.id);

  return (
    <>
      <div className="border-b border-border bg-surface-muted">
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 pt-8 sm:px-6 md:pt-10">
          <nav aria-label="Breadcrumb" className="mb-3 text-sm text-text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li><Link href="/" className="hover:text-primary-strong hover:underline">Home</Link></li>
              <li aria-hidden>/</li>
              <li><Link href="/shop" className="hover:text-primary-strong hover:underline">Shop</Link></li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="font-semibold text-primary-strong">{category.name}</li>
            </ol>
          </nav>
          <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            <CategoryIcon slug={category.slug} />
            {category.name}
          </h1>
          {category.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">
              {category.description}
            </p>
          )}
          {subcategories.length > 0 && (
            <nav aria-label="Subcategories" className="mt-4 flex flex-wrap gap-2">
              {subcategories.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/categories/${category.slug}?sub=${sub.slug}`}
                  className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-text hover:border-primary hover:text-primary-strong"
                >
                  {sub.name}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </div>
      <ProductBrowser
        params={browserParams}
        scope={{ slug: category.slug, name: category.name }}
        basePath={`/categories/${category.slug}`}
        heading={undefined}
      />
    </>
  );
}

function CategoryIcon({ slug }: { slug: string }) {
  const Icon = CATEGORY_ICONS[slug as keyof typeof CATEGORY_ICONS];
  if (!Icon) return null;
  return (
    <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong sm:inline-flex">
      <Icon size={22} />
    </span>
  );
}
