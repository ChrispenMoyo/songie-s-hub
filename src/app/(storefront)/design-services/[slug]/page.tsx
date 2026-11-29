import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { findServiceSlugRedirect, getServiceBySlug, getServiceById } from "@/lib/server/services";
import { sendDesignEnquiry } from "../enquiry-actions";
import { ButtonLink, Price, inputClasses, labelClasses } from "@/components/ui";
import { WhatsAppIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) return { title: "Service not found" };
  return {
    title: service.metaTitle ?? service.name,
    description:
      service.metaDescription ??
      service.shortDescription ??
      `${service.name} from Songie's Hub — request a quote on WhatsApp.`,
    alternates: { canonical: `/design-services/${service.slug}` },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);

  if (!service) {
    const redirectedId = await findServiceSlugRedirect(slug);
    const target = redirectedId !== null ? await getServiceById(redirectedId) : null;
    if (target?.isActive) permanentRedirect(`/design-services/${target.slug}`);
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 md:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-primary-strong hover:underline">Home</Link></li>
          <li aria-hidden>/</li>
          <li><Link href="/design-services" className="hover:text-primary-strong hover:underline">Design Services</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="font-semibold text-primary-strong">{service.name}</li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div>
          {service.images.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {service.images.map((image, index) => (
                <div
                  key={image.url}
                  className={`relative overflow-hidden rounded-(--radius-card) border border-border bg-surface-muted ${
                    index === 0 ? "col-span-2 aspect-[4/3]" : "aspect-square"
                  }`}
                >
                  <Image
                    src={image.url}
                    alt={image.alt}
                    fill
                    priority={index === 0}
                    sizes="(min-width: 1024px) 45vw, 92vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center rounded-(--radius-card) border border-dashed border-border bg-surface-muted text-sm text-text-muted">
              Sample work coming soon
            </div>
          )}
        </div>

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            {service.name}
          </h1>
          {service.shortDescription && (
            <p className="mt-2.5 leading-relaxed text-text-muted">{service.shortDescription}</p>
          )}
          <div className="mt-4">
            <Price
              priceCents={service.startingPriceCents}
              currency={service.currency}
              size="lg"
              enquiryText={service.priceLabel ?? "Request a quote"}
            />
            {service.priceLabel && service.startingPriceCents !== null && (
              <p className="mt-1 text-sm text-text-muted">{service.priceLabel}</p>
            )}
          </div>

          {service.description && (
            <div className="mt-6 whitespace-pre-line leading-relaxed text-text">
              {service.description}
            </div>
          )}

          {service.terms && (
            <div className="mt-5 rounded-xl border border-border bg-surface-muted px-4 py-3.5 text-sm leading-relaxed text-text-muted">
              {service.terms}
            </div>
          )}

          {/* Brief form */}
          <form
            action={sendDesignEnquiry}
            className="mt-8 space-y-4 rounded-(--radius-card) border border-border bg-surface-muted/60 p-5"
          >
            <input type="hidden" name="serviceId" value={service.id} />
            <input type="hidden" name="serviceType" value={service.name} />
            <p className="font-bold text-primary-strong">Request this design</p>
            <div>
              <label htmlFor="designType" className={labelClasses}>
                Tell us about your {service.name.toLowerCase()}
              </label>
              <textarea
                id="designType"
                name="designType"
                rows={4}
                maxLength={500}
                required
                placeholder="Wording, style, colours, anything important…"
                className={`${inputClasses} mt-1.5`}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="context" className={labelClasses}>
                  Event / business <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input id="context" name="context" type="text" maxLength={120} className={`${inputClasses} mt-1.5`} />
              </div>
              <div>
                <label htmlFor="sizeFormat" className={labelClasses}>
                  Size / format <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input id="sizeFormat" name="sizeFormat" type="text" maxLength={80} className={`${inputClasses} mt-1.5`} />
              </div>
              <div>
                <label htmlFor="deadline" className={labelClasses}>
                  Deadline <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input id="deadline" name="deadline" type="text" maxLength={60} className={`${inputClasses} mt-1.5`} />
              </div>
              <div>
                <label htmlFor="notes" className={labelClasses}>
                  Anything else <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input id="notes" name="notes" type="text" maxLength={200} className={`${inputClasses} mt-1.5`} />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1fa855] px-5 font-bold text-white transition hover:bg-[#178a44]"
            >
              <WhatsAppIcon size={19} /> Send enquiry on WhatsApp
            </button>
            <p className="text-xs leading-relaxed text-text-muted">
              Your brief opens in WhatsApp — we will confirm the details and quote there.
            </p>
          </form>

          <div className="mt-6">
            <ButtonLink href="/design-services" variant="outline" size="sm">
              All design services
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
