import type { Metadata } from "next";
import { ProductBrowser, type BrowserParams } from "@/components/product-browser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search",
  description: "Search the Songie's Hub catalogue.",
  robots: { index: false },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<BrowserParams>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);

  return (
    <>
      <div className="border-b border-border bg-surface-muted">
        <div className="mx-auto w-full max-w-6xl px-4 pb-6 pt-8 sm:px-6 md:pt-10">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            Search
          </h1>
          <form method="get" action="/search" className="mt-4 flex max-w-xl gap-2" role="search">
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search perfumes, detergents, kitchenware…"
              aria-label="Search products"
              maxLength={120}
              className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 text-[0.95rem] hover:border-muted focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-12 items-center rounded-lg bg-primary px-5 font-semibold text-white hover:bg-primary-strong"
            >
              Search
            </button>
          </form>
        </div>
      </div>
      {query !== "" && (
        <ProductBrowser params={params} basePath="/search" query={query} />
      )}
    </>
  );
}
