import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  featuredProductsByCategory,
  listActiveStorefrontCategories,
  listShowcaseImages,
} from "@/lib/server/catalogue-queries";
import { listActiveServices } from "@/lib/server/services";
import { getHomepageSettings, getStoreSettings } from "@/lib/server/settings";
import { ProductCard } from "@/components/product-card";
import { ProductShowcaseMarquee } from "@/components/product-showcase-marquee";
import { Reveal } from "@/components/reveal";
import { ButtonLink, EmptyState, ProductImage, Section, SectionHeading } from "@/components/ui";
import {
  ArrowRightIcon,
  BubblesIcon,
  CartIcon,
  CheckIcon,
  DropIcon,
  PenIcon,
  PotIcon,
  ShieldIcon,
  SparkleIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getStoreSettings();
  return {
    title: settings.seo.defaultTitle,
    description: settings.seo.defaultDescription,
    alternates: { canonical: "/" },
  };
}

export default async function HomePage() {
  const settings = await getStoreSettings();
  const homepage = await getHomepageSettings();
  const categories = await listActiveStorefrontCategories();
  const services = await listActiveServices();

  return (
    <>
      {homepage.sections.map((section) => {
        switch (section) {
          case "hero":
            return <Hero key={section} categories={categories} />;
          case "category_rail":
            return <ProductShowcaseSection key={section} />;
          case "category_tiles":
            return <CategoryTiles key={section} categories={categories} />;
          case "featured_amity":
            return (
              <FeaturedCategory
                key={section}
                slug="amity"
                categories={categories}
                limit={homepage.featuredPerCategory}
                tone="white"
              />
            );
          case "featured_sparkle":
            return (
              <FeaturedCategory
                key={section}
                slug="sparkle"
                categories={categories}
                limit={homepage.featuredPerCategory}
                tone="muted"
              />
            );
          case "featured_shein":
            return (
              <FeaturedCategory
                key={section}
                slug="shein-kitchenware"
                categories={categories}
                limit={homepage.featuredPerCategory}
                tone="white"
              />
            );
          case "design_services":
            return <DesignServicesFeature key={section} services={services} />;
          case "why_us":
            return <WhyUs key={section} />;
          case "how_ordering_works":
            return <HowOrderingWorks key={section} />;
          case "contact_cta":
            return <ContactCta key={section} whatsapp={settings.whatsappNumber} />;
          default:
            return null;
        }
      })}
    </>
  );
}

/* ── Hero ─────────────────────────────────────────────────────── */

async function Hero({ categories }: { categories: Awaited<ReturnType<typeof listActiveStorefrontCategories>> }) {
  const featured = (
    await Promise.all(categories.map((category) => featuredProductsByCategory(category.slug, 1)))
  )
    .flat()
    .slice(0, 3);
  const [center, left, right] = featured;

  return (
    <section className="relative overflow-hidden bg-surface-muted">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-14 pt-12 sm:px-6 md:grid-cols-2 md:items-center md:pb-20 md:pt-16">
        <div className="reveal is-visible">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary-strong">
            <SparkleIcon size={14} /> One hub, four shops
          </p>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-primary-strong sm:text-4xl md:text-[2.75rem]">
            Everyday essentials &amp; custom designs, all in {STORE_NAME}
          </h1>
          <p className="mt-4 max-w-lg text-[1.02rem] leading-relaxed text-text-muted">
            Perfumes and beauty from Amity, sparkling household cleaners, kitchen finds sourced from
            SHEIN — plus posters, invitations and wedding cards made just for you. Order easily on
            WhatsApp.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/shop" size="lg">
              Explore the shop <ArrowRightIcon size={18} />
            </ButtonLink>
            <ButtonLink href="/design-services" variant="secondary" size="lg">
              <PenIcon size={18} /> Explore design services
            </ButtonLink>
          </div>
        </div>

        {/* Image-led composition: one central product, supporting floats */}
        <div className="relative mx-auto w-full max-w-md md:max-w-none">
          <div className="relative aspect-square w-full rounded-[1.75rem] bg-primary-soft/70 shadow-(--shadow-card)">
            {center?.imageUrl ? (
              <Image
                src={center.imageUrl}
                alt={center.imageAlt}
                fill
                priority
                sizes="(min-width: 768px) 45vw, 90vw"
                className="object-contain p-10"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-primary">
                <div className="flex gap-6 text-primary/70">
                  <DropIcon size={44} />
                  <BubblesIcon size={44} />
                  <PotIcon size={44} />
                </div>
                <p className="text-sm font-semibold">Fresh catalogue coming soon</p>
              </div>
            )}
          </div>

          {left?.imageUrl && (
            <div className="float-motion absolute -left-3 bottom-8 hidden w-28 animate-(--animate-float-slow) rounded-2xl border border-border bg-surface p-2 shadow-(--shadow-card) sm:block md:-left-8 md:w-32">
              <ProductImage src={left.imageUrl} alt={left.imageAlt} className="aspect-square" sizes="130px" />
            </div>
          )}
          {right?.imageUrl && (
            <div className="float-motion absolute -right-3 top-8 hidden w-28 animate-(--animate-float-slower) rounded-2xl border border-border bg-surface p-2 shadow-(--shadow-card) sm:block md:-right-8 md:w-32">
              <ProductImage src={right.imageUrl} alt={right.imageAlt} className="aspect-square" sizes="130px" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ── Moving product-image showcase ────────────────────────────── */

const CATEGORY_ICONS = {
  amity: DropIcon,
  sparkle: BubblesIcon,
  "shein-kitchenware": PotIcon,
  "design-services": PenIcon,
} as const;

async function ProductShowcaseSection() {
  const images = await listShowcaseImages();
  if (images.length === 0) return null;

  return (
    <section aria-labelledby="collections-heading" className="bg-surface py-10 md:py-14">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SectionHeading
          id="collections-heading"
          title="Browse the collections"
          intro="A moving preview of what's in store — tap any photo to dive straight in."
        />
      </div>
      <ProductShowcaseMarquee images={images} />
    </section>
  );
}

/* ── Category tiles ───────────────────────────────────────────── */

function CategoryTiles({
  categories,
}: {
  categories: Awaited<ReturnType<typeof listActiveStorefrontCategories>>;
}) {
  return (
    <Section tone="muted" labelledBy="shop-by-category">
      <SectionHeading
        id="shop-by-category"
        title="Shop by category"
        intro="Four carefully curated ranges under one roof."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((category, index) => {
          const Icon = CATEGORY_ICONS[category.slug as keyof typeof CATEGORY_ICONS] ?? SparkleIcon;
          return (
            <Reveal key={category.id} delayMs={index * 70}>
              <Link
                href={category.kind === "services" ? "/design-services" : `/categories/${category.slug}`}
                className="flex h-full flex-col rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
              >
                <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                  <Icon size={22} />
                </span>
                <p className="font-bold text-primary-strong">{category.name}</p>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-text-muted">
                  {category.description ?? category.tagline}
                </p>
                <p className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary">
                  {category.kind === "services" ? "See services" : `View all (${category.productCount})`}
                  <ArrowRightIcon size={15} />
                </p>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

/* ── Featured category sections ───────────────────────────────── */

async function FeaturedCategory({
  slug,
  categories,
  limit,
  tone,
}: {
  slug: string;
  categories: Awaited<ReturnType<typeof listActiveStorefrontCategories>>;
  limit: number;
  tone: "white" | "muted";
}) {
  const category = categories.find((entry) => entry.slug === slug);
  if (!category) return null;
  const products = await featuredProductsByCategory(slug, limit);

  return (
    <Section tone={tone} labelledBy={`featured-${slug}`}>
      <SectionHeading
        id={`featured-${slug}`}
        title={category.name}
        intro={category.tagline ?? undefined}
        action={
          <ButtonLink href={`/categories/${slug}`} variant="outline" size="sm">
            View all {category.name} <ArrowRightIcon size={15} />
          </ButtonLink>
        }
      />
      {products.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product, index) => (
            <Reveal key={product.id} delayMs={index * 60}>
              <ProductCard product={product} priority={index === 0 && tone === "white"} />
            </Reveal>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No products here yet"
          body="The owner is preparing this range. Please check back soon, or ask us about it on WhatsApp."
        />
      )}
    </Section>
  );
}

/* ── Design services feature ──────────────────────────────────── */

function DesignServicesFeature({
  services,
}: {
  services: Awaited<ReturnType<typeof listActiveServices>>;
}) {
  return (
    <Section tone="soft" labelledBy="design-services-feature">
      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:items-center">
        <Reveal>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-bold text-primary-strong shadow-sm">
            <PenIcon size={14} /> Designing Services
          </p>
          <h2 id="design-services-feature" className="mt-4 text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            Made-for-you design work
          </h2>
          <p className="mt-3 max-w-lg leading-relaxed text-text-muted">
            Posters that get noticed, invitations that set the tone, wedding cards worth keeping and
            flyers that sell — designed around your event or business.
          </p>
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {["Posters & flyers", "Invitations", "Wedding cards", "Custom requests"].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm font-semibold text-text">
                <span className="text-primary">
                  <CheckIcon size={16} />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href="/design-services">
              Explore design services <ArrowRightIcon size={17} />
            </ButtonLink>
          </div>
        </Reveal>

        <Reveal delayMs={90}>
          {services.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {services.slice(0, 4).map((service) => (
                <Link
                  key={service.id}
                  href={`/design-services/${service.slug}`}
                  className="group overflow-hidden rounded-xl border border-border bg-surface shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)"
                >
                  <div className="relative aspect-[4/3] bg-primary-soft/40">
                    {service.imageUrl ? (
                      <Image
                        src={service.imageUrl}
                        alt={service.imageAlt}
                        fill
                        sizes="(min-width: 768px) 220px, 45vw"
                        className="object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-primary/50">
                        <PenIcon size={30} />
                      </span>
                    )}
                  </div>
                  <p className="px-3 py-2.5 text-sm font-semibold text-text group-hover:text-primary-strong">
                    {service.name}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-(--radius-card) border border-dashed border-primary/25 bg-surface p-6 text-center text-sm text-text-muted">
              The design portfolio is being prepared. Ask on WhatsApp about posters, invitations,
              wedding cards and flyers.
            </div>
          )}
        </Reveal>
      </div>
    </Section>
  );
}

/* ── Trust points (no invented claims) ────────────────────────── */

function WhyUs() {
  const points = [
    {
      icon: <SparkleIcon size={20} />,
      title: "Curated, not cluttered",
      body: "A hand-picked catalogue across four ranges, so you find what you actually need.",
    },
    {
      icon: <WhatsAppIcon size={20} />,
      title: "Real conversation",
      body: "Every order is confirmed by a person on WhatsApp — ask anything before you commit.",
    },
    {
      icon: <PenIcon size={20} />,
      title: "One hub, many needs",
      body: "From perfume to pot lids to wedding invitations, without visiting four different shops.",
    },
  ];
  return (
    <Section tone="white" labelledBy="why-us">
      <SectionHeading id="why-us" title="Why shop with Songie's Hub?" />
      <div className="grid gap-4 md:grid-cols-3">
        {points.map((point, index) => (
          <Reveal key={point.title} delayMs={index * 70}>
            <div className="h-full rounded-(--radius-card) border border-border bg-surface p-6 shadow-(--shadow-card)">
              <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                {point.icon}
              </span>
              <p className="font-bold text-primary-strong">{point.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{point.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/* ── How ordering works ───────────────────────────────────────── */

function HowOrderingWorks() {
  const steps = [
    {
      icon: <SparkleIcon size={20} />,
      title: "1 · Browse & add",
      body: "Fill your order list while you browse — no account needed.",
    },
    {
      icon: <CartIcon size={20} />,
      title: "2 · Review your list",
      body: "Check quantities, add your name, area and any notes.",
    },
    {
      icon: <WhatsAppIcon size={20} />,
      title: "3 · Send on WhatsApp",
      body: "Your list opens in WhatsApp. We confirm availability, totals and next steps in chat.",
    },
  ];
  return (
    <Section tone="muted" labelledBy="how-ordering">
      <SectionHeading
        id="how-ordering"
        title="How ordering works"
        intro="Simple, personal, and confirmed by a real person."
      />
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <Reveal key={step.title} delayMs={index * 80}>
            <li className="h-full rounded-(--radius-card) border border-border bg-surface p-6 shadow-(--shadow-card)">
              <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                {step.icon}
              </span>
              <p className="font-bold text-primary-strong">{step.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{step.body}</p>
            </li>
          </Reveal>
        ))}
      </ol>
      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-primary/15 bg-primary-soft/40 px-4 py-3.5 text-sm text-primary-strong">
        <ShieldIcon size={18} />
        <p>
          Your order is submitted as a WhatsApp message and only confirmed once the seller replies —
          nothing is charged automatically.
        </p>
      </div>
    </Section>
  );
}

/* ── Contact CTA ──────────────────────────────────────────────── */

function ContactCta({ whatsapp }: { whatsapp: string }) {
  return (
    <Section tone="white">
      <Reveal>
        <div className="rounded-[1.5rem] bg-primary px-6 py-12 text-center text-white sm:px-12">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Not sure what you need? Just ask.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-white/85">
            Questions about a product, a custom design, or an order you have in mind — send a
            message and we will help you figure it out.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                "Hello Songie's Hub! I have a question.",
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#1fa855] px-6 font-semibold text-white transition hover:bg-[#178a44]"
            >
              <WhatsAppIcon size={19} /> Message us on WhatsApp
            </a>
            <ButtonLink
              href="/contact"
              variant="ghost"
              size="lg"
              className="text-white hover:bg-white/10"
            >
              Contact details <ArrowRightIcon size={17} />
            </ButtonLink>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}
