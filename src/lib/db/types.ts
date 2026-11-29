/**
 * Shapes of the JSON snapshots stored on `enquiries`. They deliberately
 * duplicate display values (name, option labels, price) so the record stays
 * truthful even if the catalogue changes afterwards.
 */

export interface EnquiryOrderOption {
  option: string;
  value: string;
}

export interface EnquiryOrderItem {
  productId: number | null;
  name: string;
  options: EnquiryOrderOption[];
  quantity: number;
  /** `null` when the price has to be confirmed. */
  unitPriceCents: number | null;
  lineTotalCents: number | null;
  /** Three-letter ISO code, or `null` when the line is enquiry-only. */
  currency: string | null;
}

/** One labelled field of a design brief, e.g. `{ label: "Deadline", value: "12 Dec" }`. */
export interface DesignEnquiryDetails {
  label: string;
  value: string;
}
