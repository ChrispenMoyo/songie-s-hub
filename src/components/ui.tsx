import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { AVAILABILITY_LABELS } from "@/lib/catalogue/types";
import { ImageIcon } from "./icons";

/* ── Buttons ──────────────────────────────────────────────────── */

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55";

const buttonVariants = {
  primary: "bg-primary text-white hover:bg-primary-strong shadow-sm",
  secondary: "bg-primary-soft text-primary-strong hover:bg-primary-soft-hover",
  outline: "border border-border bg-surface text-text hover:border-muted hover:bg-surface-muted",
  ghost: "text-primary-strong hover:bg-primary-soft/60",
  danger: "bg-danger text-white hover:bg-danger/90",
  whatsapp: "bg-[#1fa855] text-white hover:bg-[#178a44] shadow-sm",
} as const;

const buttonSizes = {
  sm: "min-h-9 px-3.5 text-sm",
  md: "min-h-11 px-5 text-[0.95rem]",
  lg: "min-h-12 px-6 text-base",
} as const;

type ButtonVariant = keyof typeof buttonVariants;
type ButtonSize = keyof typeof buttonSizes;

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className = ""): string {
  return `${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`.trim();
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}

/* ── Badges & chips ───────────────────────────────────────────── */

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "brand";
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    neutral: "bg-surface-muted text-text-muted border-border",
    success: "bg-success-soft text-success border-success/20",
    warning: "bg-warning-soft text-warning border-warning/25",
    danger: "bg-danger-soft text-danger border-danger/25",
    brand: "bg-primary-soft text-primary-strong border-primary/15",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Availability badge only when the state is worth flagging. */
export function AvailabilityBadge({ availability }: { availability: string }) {
  if (availability === "in_stock") return null;
  const tone = availability === "out_of_stock" ? "danger" : availability === "pre_order" ? "warning" : "brand";
  const label = AVAILABILITY_LABELS[availability as keyof typeof AVAILABILITY_LABELS] ?? availability;
  return <Badge tone={tone}>{label}</Badge>;
}

/* ── Price ────────────────────────────────────────────────────── */

export function Price({
  priceCents,
  compareAtPriceCents,
  currency,
  size = "md",
  enquiryText = "Contact for price",
}: {
  priceCents: number | null;
  compareAtPriceCents?: number | null;
  currency: string;
  size?: "md" | "lg";
  enquiryText?: string;
}) {
  if (priceCents === null) {
    return <span className="font-bold text-primary-strong">{enquiryText}</span>;
  }
  const compare = compareAtPriceCents ?? null;
  const showCompare = compare !== null && compare > priceCents;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`font-bold text-primary-strong ${size === "lg" ? "text-2xl" : "text-base"}`}>
        {formatMoney(priceCents, currency)}
      </span>
      {showCompare && compare !== null && (
        <s className="text-sm text-text-muted">{formatMoney(compare, currency)}</s>
      )}
    </span>
  );
}

/* ── Product image with graceful fallback ─────────────────────── */

export function ProductImage({
  src,
  alt,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw",
  className = "aspect-square",
  priority = false,
}: {
  src: string | null;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div className={`flex w-full items-center justify-center bg-surface-muted text-muted ${className}`}>
        <ImageIcon size={28} />
        <span className="sr-only">No image available</span>
      </div>
    );
  }
  return (
    <div className={`relative w-full overflow-hidden bg-surface-muted ${className}`}>
      {/* object-contain so packaging/labels are never cropped away */}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        className="object-contain"
      />
    </div>
  );
}

/* ── Section shell ────────────────────────────────────────────── */

export function Section({
  children,
  className = "",
  tone = "white",
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  tone?: "white" | "muted" | "soft";
  labelledBy?: string;
}) {
  const tones = { white: "bg-surface", muted: "bg-surface-muted", soft: "bg-primary-soft/45" } as const;
  return (
    <section aria-labelledby={labelledBy} className={`${tones[tone]} ${className}`}>
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 md:py-16">{children}</div>
    </section>
  );
}

export function SectionHeading({
  id,
  title,
  action,
  intro,
}: {
  id?: string;
  title: string;
  action?: ReactNode;
  intro?: string;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} className="text-xl font-bold tracking-tight text-primary-strong sm:text-2xl">
          {title}
        </h2>
        {intro && <p className="mt-1.5 max-w-2xl text-sm text-text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Empty state ──────────────────────────────────────────────── */

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-(--radius-card) border border-dashed border-border bg-surface-muted/60 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-semibold text-primary-strong">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-sm text-text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Form field helpers (shared by storefront + admin) ───────── */

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm font-medium text-danger">
      {message}
    </p>
  );
}

export const inputClasses =
  "w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[0.95rem] text-text " +
  "placeholder:text-muted hover:border-muted focus:border-primary focus:outline-none " +
  "disabled:cursor-not-allowed disabled:bg-surface-muted aria-[invalid]:border-danger";

export const labelClasses = "block text-sm font-semibold text-primary-strong";
