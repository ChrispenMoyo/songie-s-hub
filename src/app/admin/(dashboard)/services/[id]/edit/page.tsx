import { notFound } from "next/navigation";
import { getServiceById, listServiceImagesForAdmin } from "@/lib/server/services";
import { prevBool, prevInt, prevOptionalString, prevPriceCents, prevString, prevStringValues } from "@/lib/server/form-restore";
import { ServiceForm } from "../../service-form";

export const dynamic = "force-dynamic";

export default async function EditServicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const serviceId = Number(id);
  if (!Number.isInteger(serviceId) || serviceId <= 0) notFound();

  const service = await getServiceById(serviceId);
  if (!service) notFound();

  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("err_") && typeof value === "string") errors[key.slice(4)] = value;
  }
  const notice =
    query.created === "1" ? "Service created." : query.saved === "1" ? "Changes saved." : undefined;
  // A failed save redirects back here with the typed values as prev_* params,
  // layered over the persisted service so unsaved edits are not lost.
  const prev = prevStringValues(query);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Edit design service</h1>
      <p className="mt-1 text-sm text-text-muted">{service.name}</p>
      <div className="mt-6">
        <ServiceForm
          values={{
            id: service.id,
            name: prevString(prev?.name, service.name),
            slug: prevString(prev?.slug, service.slug),
            shortDescription: prevOptionalString(prev?.shortDescription, service.shortDescription),
            description: prevOptionalString(prev?.description, service.description),
            startingPriceCents: prevPriceCents(prev?.startingPrice, service.startingPriceCents),
            currency: prevString(prev?.currency, service.currency),
            priceLabel: prevOptionalString(prev?.priceLabel, service.priceLabel),
            terms: prevOptionalString(prev?.terms, service.terms),
            isActive: prevBool(prev?.isActive, service.isActive),
            sortOrder: prevInt(prev?.sortOrder, service.sortOrder, 0, 100_000)!,
            metaTitle: prevOptionalString(prev?.metaTitle, service.metaTitle),
            metaDescription: prevOptionalString(prev?.metaDescription, service.metaDescription),
            images: (await listServiceImagesForAdmin(service.id)).map((image) => ({
              mediaId: image.mediaId,
              storageKey: image.storageKey,
              altText: image.altText,
            })),
          }}
          errors={errors}
          notice={notice}
        />
      </div>
    </div>
  );
}
