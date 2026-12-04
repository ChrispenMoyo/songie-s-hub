import { getStoreSettings } from "@/lib/server/settings";
import { prevBool, prevInt, prevOptionalString, prevPriceCents, prevString, prevStringValues } from "@/lib/server/form-restore";
import { ServiceForm } from "../service-form";

export const dynamic = "force-dynamic";

export default async function NewServicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const settings = await getStoreSettings();
  // A failed save redirects back here with the typed values as prev_* params.
  const prev = prevStringValues(query);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Add design service</h1>
      <div className="mt-6">
        <ServiceForm
          values={{
            name: prevString(prev?.name, ""),
            slug: prevString(prev?.slug, ""),
            shortDescription: prevOptionalString(prev?.shortDescription, null),
            description: prevOptionalString(prev?.description, null),
            startingPriceCents: prevPriceCents(prev?.startingPrice, null),
            currency: prevString(prev?.currency, settings.currency),
            priceLabel: prevOptionalString(prev?.priceLabel, null),
            terms: prevOptionalString(prev?.terms, null),
            isActive: prevBool(prev?.isActive, true),
            sortOrder: prevInt(prev?.sortOrder, 0, 0, 100_000)!,
            metaTitle: prevOptionalString(prev?.metaTitle, null),
            metaDescription: prevOptionalString(prev?.metaDescription, null),
            images: [],
          }}
        />
      </div>
    </div>
  );
}
