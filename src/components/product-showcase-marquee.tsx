"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { PauseIcon, PlayIcon } from "./icons";

export interface ShowcaseImage {
  href: string;
  url: string;
  alt: string;
}

/** Fixed square tiles keep the strip uniform without cropping products. */
const TILE_CLASSES =
  "block h-24 w-24 overflow-hidden rounded-xl border border-border bg-surface-muted shadow-(--shadow-card) transition duration-300 hover:-translate-y-0.5 hover:shadow-(--shadow-lift)";
const TILE_SIZES = "(min-width: 768px) 128px, (min-width: 640px) 112px, 96px";

/**
 * Continuous right-to-left product-image strip for the homepage — pure CSS
 * animation (no rAF loop), rendering two copies of the same sequence for a
 * seamless -50% loop. Pauses on hover/focus/press, ships an accessible
 * pause/play control, and under prefers-reduced-motion it becomes a static,
 * manually scrollable strip with the duplicate copy hidden.
 */
export function ProductShowcaseMarquee({ images }: { images: ShowcaseImage[] }) {
  const [paused, setPaused] = useState(false);
  if (images.length === 0) return null;

  const tile = (image: ShowcaseImage, duplicate: boolean, index: number) => (
    <li key={`${duplicate ? "b" : "a"}-${index}`} className="shrink-0">
      <Link
        href={image.href}
        tabIndex={duplicate ? -1 : undefined}
        aria-hidden={duplicate || undefined}
        className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span className={TILE_CLASSES}>
          <Image
            src={image.url}
            alt={duplicate ? "" : image.alt}
            width={128}
            height={128}
            sizes={TILE_SIZES}
            loading="lazy"
            className="h-full w-full object-contain p-1.5"
          />
        </span>
      </Link>
    </li>
  );

  return (
    <div>
      <div className="mx-auto mb-3 flex w-full max-w-6xl justify-end px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-text-muted hover:border-muted hover:text-text"
        >
          {paused ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
          {paused ? "Play" : "Pause"}
        </button>
      </div>
      <div className="marquee-viewport overflow-hidden">
        <div className={`marquee-track flex w-max ${paused ? "is-paused" : ""}`}>
          <ul aria-label="Product photos" className="marquee-copy flex gap-3 pr-3">
            {images.map((image, index) => tile(image, false, index))}
          </ul>
          <ul aria-hidden="true" className="marquee-copy flex gap-3 pr-3">
            {images.map((image, index) => tile(image, true, index))}
          </ul>
        </div>
      </div>
    </div>
  );
}
