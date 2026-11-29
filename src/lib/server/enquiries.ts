import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { enquiries } from "../db/schema";
import type { DesignEnquiryDetails, EnquiryOrderItem } from "../db/types";
import type { EnquiryStatus, EnquiryType } from "../constants";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Human-friendly reference, e.g. `SH-O-7K2M9X4Q`. Shown in the WhatsApp message. */
export function generateReference(type: EnquiryType): string {
  const prefix = type === "order" ? "SH-O" : "SH-D";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) code += ALPHABET[byte % 32];
  return `${prefix}-${code}`;
}

export interface SaveOrderDraftInput {
  items: EnquiryOrderItem[];
  totalCents: number | null;
  currency: string | null;
  customerName: string | null;
  deliveryArea: string | null;
  notes: string | null;
  whatsappMessage: string;
}

export async function saveOrderDraft(input: SaveOrderDraftInput): Promise<string> {
  const reference = generateReference("order");
  await getDb().insert(enquiries).values({
    reference,
    type: "order",
    status: "draft",
    itemsJson: input.items,
    totalCents: input.totalCents,
    currency: input.currency,
    customerName: input.customerName?.slice(0, 120) ?? null,
    deliveryArea: input.deliveryArea?.slice(0, 120) ?? null,
    notes: input.notes?.slice(0, 2000) ?? null,
    whatsappMessage: input.whatsappMessage.slice(0, 8000),
    statusChangedAt: new Date(),
  });
  return reference;
}

export interface SaveDesignEnquiryInput {
  serviceId: number | null;
  serviceName: string;
  details: DesignEnquiryDetails[];
  whatsappMessage: string;
}

export async function saveDesignEnquiry(input: SaveDesignEnquiryInput): Promise<string> {
  const reference = generateReference("design");
  await getDb().insert(enquiries).values({
    reference,
    type: "design",
    status: "draft",
    serviceId: input.serviceId,
    detailsJson: [
      { label: "Service", value: input.serviceName },
      ...input.details.filter((detail) => detail.value.trim() !== ""),
    ],
    whatsappMessage: input.whatsappMessage.slice(0, 8000),
    statusChangedAt: new Date(),
  });
  return reference;
}

export interface AdminEnquiryListQuery {
  status?: EnquiryStatus | "all";
  type?: EnquiryType | "all";
  page?: number;
}

export async function listEnquiriesForAdmin(query: AdminEnquiryListQuery) {
  const perPage = 25;
  const page = Math.max(query.page ?? 1, 1);
  const conditions = [];
  if (query.status && query.status !== "all") conditions.push(eq(enquiries.status, query.status));
  if (query.type && query.type !== "all") conditions.push(eq(enquiries.type, query.type));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const totalRows = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(enquiries)
    .where(where);
  const total = totalRows[0]?.n ?? 0;

  const rows = await getDb()
    .select()
    .from(enquiries)
    .where(where)
    .orderBy(desc(enquiries.createdAt))
    .limit(perPage)
    .offset((page - 1) * perPage);

  return { rows, total, page, perPage, pageCount: Math.max(1, Math.ceil(total / perPage)) };
}

export async function updateEnquiryStatus(enquiryId: number, status: EnquiryStatus, adminNote?: string | null): Promise<void> {
  await getDb()
    .update(enquiries)
    .set({
      status,
      statusChangedAt: new Date(),
      ...(typeof adminNote === "string" ? { adminNote: adminNote.slice(0, 1000) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(enquiries.id, enquiryId));
}

export async function deleteEnquiry(enquiryId: number): Promise<void> {
  await getDb().delete(enquiries).where(eq(enquiries.id, enquiryId));
}

export async function enquiryCountsByStatus(): Promise<Record<EnquiryStatus | "all", number>> {
  const rows = await getDb()
    .select({ status: enquiries.status, n: sql<number>`count(*)::int` })
    .from(enquiries)
    .groupBy(enquiries.status);
  const counts: Record<string, number> = { all: 0, draft: 0, contacted: 0, confirmed: 0, closed: 0 };
  for (const row of rows) {
    counts[row.status] = row.n;
    counts.all += row.n;
  }
  return counts as Record<EnquiryStatus | "all", number>;
}
