import Link from "next/link";
import { deleteEnquiryAction, updateEnquiryAction } from "@/app/admin/actions";
import { enquiryCountsByStatus, listEnquiriesForAdmin } from "@/lib/server/enquiries";
import { Badge, EmptyState } from "@/components/ui";
import { InboxIcon } from "@/components/icons";
import { formatMoney } from "@/lib/money";
import type { EnquiryStatus } from "@/lib/constants";

export const dynamic = "force-dynamic";

const STATUS_FILTERS: { value: "all" | EnquiryStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "confirmed", label: "Confirmed" },
  { value: "closed", label: "Closed" },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = STATUS_FILTERS.some((filter) => filter.value === params.status)
    ? (params.status as "all" | EnquiryStatus)
    : "all";
  const page = Math.max(Number(params.page ?? "1") || 1, 1);
  const result = await listEnquiriesForAdmin({ status, page });
  const counts = await enquiryCountsByStatus();

  return (
    <div>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Orders &amp; enquiries</h1>
        <p className="mt-1 max-w-2xl text-sm text-text-muted">
          A copy of every order or design brief a customer sent through WhatsApp. Nothing here is
          paid or confirmed — use it to track follow-ups in the chat.
        </p>
      </div>

      <nav aria-label="Filter by status" className="mt-5 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => (
          <Link
            key={filter.value}
            href={filter.value === "all" ? "/admin/orders" : `/admin/orders?status=${filter.value}`}
            aria-current={status === filter.value ? "true" : undefined}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              status === filter.value
                ? "border-primary bg-primary text-white"
                : "border-border text-text-muted hover:border-muted hover:text-text"
            }`}
          >
            {filter.label} {counts[filter.value] > 0 && <span className="opacity-75">({counts[filter.value]})</span>}
          </Link>
        ))}
      </nav>

      {result.rows.length > 0 ? (
        <div className="mt-5 space-y-4">
          {result.rows.map((row) => (
            <article key={row.id} className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-text-muted">{row.reference}</p>
                  <p className="mt-0.5 font-bold text-primary-strong">
                    {row.type === "order" ? "Order draft" : "Design enquiry"}
                    {row.customerName ? ` — ${row.customerName}` : ""}
                  </p>
                  <p className="text-xs text-text-muted">
                    {row.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    {row.deliveryArea ? ` · ${row.deliveryArea}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {row.status === "draft" ? <Badge tone="brand">New</Badge> : <Badge>{row.status}</Badge>}
                  {row.totalCents !== null && row.currency && (
                    <Badge tone="success">{formatMoney(row.totalCents, row.currency)}</Badge>
                  )}
                </div>
              </div>

              {/* Items or brief details */}
              {row.type === "order" && row.itemsJson && row.itemsJson.length > 0 && (
                <ul className="mt-3 divide-y divide-border/70 rounded-xl bg-surface-muted/70 px-4 text-sm">
                  {row.itemsJson.map((item, index) => (
                    <li key={index} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                      <span>
                        <span className="font-semibold text-text">{item.name}</span>
                        {item.options.length > 0 && (
                          <span className="text-text-muted"> — {item.options.map((option) => `${option.option}: ${option.value}`).join(", ")}</span>
                        )}
                        <span className="text-text-muted"> × {item.quantity}</span>
                      </span>
                      <span className="text-text-muted">
                        {item.lineTotalCents !== null && item.currency
                          ? formatMoney(item.lineTotalCents, item.currency)
                          : "To confirm"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {row.type === "design" && row.detailsJson && row.detailsJson.length > 0 && (
                <dl className="mt-3 space-y-1 rounded-xl bg-surface-muted/70 px-4 py-3 text-sm">
                  {row.detailsJson.map((detail, index) => (
                    <div key={index}>
                      <dt className="inline font-semibold text-text">{detail.label}: </dt>
                      <dd className="inline text-text-muted">{detail.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {row.notes && (
                <p className="mt-3 rounded-xl bg-surface-muted/70 px-4 py-2.5 text-sm text-text-muted">
                  <span className="font-semibold text-text">Customer notes: </span>
                  {row.notes}
                </p>
              )}
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-primary">View exact WhatsApp message</summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-xl bg-surface-muted px-4 py-3 text-xs leading-relaxed text-text">{row.whatsappMessage}</pre>
              </details>

              {/* Status + admin note */}
              <form action={updateEnquiryAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
                <input type="hidden" name="id" value={row.id} />
                <div>
                  <label htmlFor={`status-${row.id}`} className="block text-xs font-semibold text-primary-strong">
                    Status
                  </label>
                  <select
                    id={`status-${row.id}`}
                    name="status"
                    defaultValue={row.status}
                    className="mt-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                  >
                    <option value="draft">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div className="min-w-48 flex-1">
                  <label htmlFor={`note-${row.id}`} className="block text-xs font-semibold text-primary-strong">
                    Internal note <span className="font-normal text-text-muted">(not shown to customers)</span>
                  </label>
                  <input
                    id={`note-${row.id}`}
                    name="adminNote"
                    defaultValue={row.adminNote ?? ""}
                    maxLength={1000}
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                  />
                </div>
                <button type="submit" className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-strong">
                  Save
                </button>
              </form>
              {/* Two-step, JS-free confirmation for the destructive delete. */}
              <details className="mt-2">
                <summary className="inline-block cursor-pointer list-none text-xs font-semibold text-danger hover:underline">
                  Delete this record…
                </summary>
                <form action={deleteEnquiryAction} className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft/50 px-3 py-2">
                  <input type="hidden" name="id" value={row.id} />
                  <span className="text-xs text-danger">
                    Permanently delete {row.reference}
                    {row.customerName ? ` — ${row.customerName}` : ""}? This cannot be undone.
                  </span>
                  <button type="submit" className="min-h-8 rounded-lg bg-danger px-3 text-xs font-semibold text-white hover:bg-danger/90">
                    Yes, delete it
                  </button>
                </form>
              </details>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <EmptyState
            icon={<InboxIcon size={30} />}
            title="No orders or enquiries here yet"
            body="When a customer taps “Send order on WhatsApp”, a copy of their message is saved so you never lose track."
          />
        </div>
      )}

      {result.pageCount > 1 && (
        <nav aria-label="Pages" className="mt-5 flex justify-center gap-2">
          {Array.from({ length: result.pageCount }, (_, index) => index + 1).map((candidate) => (
            <Link
              key={candidate}
              href={`/admin/orders?status=${status}&page=${candidate}`}
              aria-current={candidate === result.page ? "page" : undefined}
              className={`min-w-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold ${
                candidate === result.page
                  ? "border-primary bg-primary text-white"
                  : "border-border text-text hover:border-muted"
              }`}
            >
              {candidate}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
