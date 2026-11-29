"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * Product gallery: large image with thumbnail selection. Keyboard
 * accessible (thumbnails are buttons), no layout shift (aspect reserved).
 */
export function ProductGallery({
  images,
  productName,
}: {
  images: { url: string; alt: string }[];
  productName: string;
}) {
  const [selected, setSelected] = useState(0);
  const active = images[selected] ?? images[0];

  if (!active) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-(--radius-card) border border-border bg-surface-muted text-muted">
        No image available
      </div>
    );
  }

  return (
    <div>
      <div className="relative aspect-square w-full overflow-hidden rounded-(--radius-card) border border-border bg-surface-muted">
        <Image
          key={active.url}
          src={active.url}
          alt={active.alt || productName}
          fill
          priority
          sizes="(min-width: 1024px) 45vw, 92vw"
          className="object-contain"
        />
      </div>

      {images.length > 1 && (
        <ul className="mt-3 flex gap-2.5 overflow-x-auto pb-1" aria-label="Product photos">
          {images.map((image, index) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-pressed={index === selected}
                aria-label={`Photo ${index + 1}: ${image.alt || productName}`}
                className={`relative block h-18 w-18 overflow-hidden rounded-lg border-2 transition ${
                  index === selected
                    ? "border-primary"
                    : "border-transparent opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={image.url}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-contain"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
