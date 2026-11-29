import type { ProductAvailability } from "../constants";

/** Everything a product card renders. Built by the catalogue query layer. */
export interface ProductCardView {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  currency: string;
  availability: ProductAvailability;
  /** True when the owner has not configured a price. */
  isEnquiryOnly: boolean;
  imageUrl: string | null;
  imageAlt: string;
  categoryName: string;
  categorySlug: string;
}

export interface ProductOptionValueView {
  id: number;
  value: string;
  priceDeltaCents: number;
  sku: string | null;
}

export interface ProductOptionView {
  id: number;
  name: string;
  values: ProductOptionValueView[];
}

export interface ProductGalleryImage {
  mediaId: number;
  url: string;
  alt: string;
}

export interface ProductDetailView extends ProductCardView {
  sku: string | null;
  brand: string | null;
  description: string | null;
  stockQuantity: number | null;
  options: ProductOptionView[];
  images: ProductGalleryImage[];
  subcategoryName: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: Date;
}

/** An attribute filter group computed from a category's actual option values. */
export interface AttributeFilterGroup {
  optionName: string;
  values: { id: number; value: string; count: number }[];
}

export const AVAILABILITY_LABELS: Record<ProductAvailability, string> = {
  in_stock: "In stock",
  out_of_stock: "Out of stock",
  pre_order: "Pre-order",
  enquire: "Enquire",
};

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A–Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export function isSortOption(value: string | undefined): value is SortOption {
  return SORT_OPTIONS.some((option) => option.value === value);
}
