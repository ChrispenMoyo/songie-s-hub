import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { listActiveServices } from "@/lib/server/services";
import { Reveal } from "@/components/reveal";
import { EmptyState, Section, SectionHeading, inputClasses, labelClasses } from "@/components/ui";
import { CheckIcon, PenIcon } from "@/components/icons";
import { sendDesignEnquiry } from "./enquiry-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Designing services — posters, invitations, wedding cards & flyers",
  description:
    "Custom graphic design from Songie's Hub: posters, invitations, wedding cards, flyers and other custom work. Send your brief and get a quote on WhatsApp.",
  alternates: { canonical: "/design-services" },
};

export default async function DesignServicesPage() {
  const services = await listActiveServices();

  return (
    <>
      {/* Intro hero */}
      <section className="bg-surface-muted">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary-strong">
              <PenIcon size={14} /> Designing Services
            </p>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-primary-strong sm:text-4xl">
              Custom designs, made for your moment
            </h1>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-text-muted">
              From eye-catching business posters to wedding invitations worth keeping — tell us what
              you need and we will design it with you. Every enquiry is a short conversation on
              WhatsApp, so you get a quote that fits your exact request.
            </p>
          </div>
        </div>
      </section>

      {/* Service catalogue */}
      <Section tone="white" labelledBy="services-heading">
        <SectionHeading
          id="services-heading"
          title="What can I order?"
          intro="Pick a service to see examples and send a structured brief — or use the enquiry form below for anything else."
        />
        {services.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <Reveal key={service.id} delayMs={index * 60}>
                <Link
                  href={`/design-services/${service.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
                >
                  <div className="relative aspect-[4/3] bg-primary-soft/40">
                    {service.imageUrl ? (
                      <Image
                        src={service.imageUrl}
                        alt={service.imageAlt}
                        fill
                        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-primary/50">
                        <PenIcon size={32} />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="font-bold text-primary-strong">{service.name}</p>
                    {service.shortDescription && (
                      <p className="mt-1 line-clamp-2 flex-1 text-sm text-text-muted">
                        {service.shortDescription}
                      </p>
                    )}
                    <p className="mt-3 text-sm font-bold text-primary">
                      {service.priceLabel ??
                        (service.startingPriceCents !== null
                          ? "See details for pricing"
                          : "Request a quote")}
                    </p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<PenIcon size={30} />}
            title="The design portfolio is being prepared"
            body="You can still enquire about posters, invitations, wedding cards and flyers using the form below."
          />
        )}
      </Section>

      {/* Enquiry brief */}
      <Section tone="muted" labelledBy="enquiry-heading">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <h2 id="enquiry-heading" className="text-2xl font-extrabold tracking-tight text-primary-strong">
              Tell us about your design
            </h2>
            <p className="mt-3 leading-relaxed text-text-muted">
              Fill in what you can — the more we know, the better the first draft. When you send the
              brief, it opens in WhatsApp where we discuss ideas, pricing and timing.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "No payment or commitment until you are happy with the quote",
                "Your brief arrives structured, so nothing gets lost",
                "Perfect for posters, invitations, wedding cards, flyers and more",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm font-semibold text-text">
                  <span className="mt-0.5 text-primary">
                    <CheckIcon size={17} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delayMs={80}>
            <form
              action={sendDesignEnquiry}
              className="space-y-4 rounded-(--radius-card) border border-border bg-surface p-6 shadow-(--shadow-card)"
            >
              <div>
                <label htmlFor="serviceType" className={labelClasses}>
                  What do you need designed?
                </label>
                <select id="serviceType" name="serviceType" className={`${inputClasses} mt-1.5`}>
                  <option value="">Choose a type…</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.name}>
                      {service.name}
                    </option>
                  ))}
                  <option value="Poster">Poster</option>
                  <option value="Invitation">Invitation</option>
                  <option value="Wedding card">Wedding card</option>
                  <option value="Flyer">Flyer</option>
                  <option value="Other">Something else</option>
                </select>
              </div>
              <div>
                <label htmlFor="designType" className={labelClasses}>
                  Describe the design
                </label>
                <textarea
                  id="designType"
                  name="designType"
                  rows={4}
                  maxLength={500}
                  placeholder="What is it for, what should it say, any style you have in mind…"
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
                  <input
                    id="sizeFormat"
                    name="sizeFormat"
                    type="text"
                    maxLength={80}
                    placeholder="e.g. A4, square for WhatsApp status"
                    className={`${inputClasses} mt-1.5`}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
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
                Send design enquiry on WhatsApp
              </button>
              <p className="text-xs leading-relaxed text-text-muted">
                Your brief opens in WhatsApp addressed to us. We will reply with next steps and a
                quote — no obligation.
              </p>
            </form>
          </Reveal>
        </div>
      </Section>
    </>
  );
}
