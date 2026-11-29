import { getStoreSettings } from "@/lib/server/settings";
import { ServiceForm } from "../service-form";

export const dynamic = "force-dynamic";

export default async function NewServicePage() {
  const settings = await getStoreSettings();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Add design service</h1>
      <div className="mt-6">
        <ServiceForm
          values={{
            name: "",
            slug: "",
            shortDescription: null,
            description: null,
            startingPriceCents: null,
            currency: settings.currency,
            priceLabel: null,
            terms: null,
            isActive: true,
            sortOrder: 0,
            metaTitle: null,
            metaDescription: null,
            images: [],
          }}
        />
      </div>
    </div>
  );
}
