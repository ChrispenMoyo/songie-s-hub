import Link from "next/link";
import { listActiveServices } from "@/lib/server/services";
import { getDb } from "@/lib/db";
import { designServices } from "@/lib/db/schema";
import { asc, eq, sql } from "drizzle-orm";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const params = await searchParams;
  const all = getDb()
    .select({
      id: designServices.id,
      name: designServices.name,
      slug: designServices.slug,
      startingPriceCents: designServices.startingPriceCents,
      currency: designServices.currency,
      priceLabel: designServices.priceLabel,
      isActive: designServices.isActive,
      sortOrder: designServices.sortOrder,
    })
    .from(designServices)
    .orderBy(asc(designServices.sortOrder), asc(designServices.id))
    .all();
  void listActiveServices;
  void sql;
  void eq;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Design services</h1>
          <p className="mt-1 text-sm text-text-muted">
            What customers can request — posters, invitations, wedding cards, flyers and more.
          </p>
        </div>
        <ButtonLink href="/admin/services/new">
          <PlusIcon size={16} /> Add service
        </ButtonLink>
      </div>

      {params.deleted && (
        <p role="status" className="mt-4 rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          Service deleted.
        </p>
      )}

      {all.length > 0 ? (
        <div className="mt-5 overflow-x-auto rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card)">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-text-muted">
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {all.map((service) => (
                <tr key={service.id} className="hover:bg-surface-muted/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/services/${service.id}/edit`} className="font-semibold text-text hover:text-primary-strong">
                      {service.name}
                    </Link>
                    <span className="block text-xs text-text-muted">/design-services/{service.slug}</span>
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {service.priceLabel ??
                      (service.startingPriceCents !== null
                        ? `From ${formatMoney(service.startingPriceCents, service.currency)}`
                        : "Quote on request")}
                  </td>
                  <td className="px-4 py-3">
                    {service.isActive ? <Badge tone="success">Active</Badge> : <Badge>Hidden</Badge>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/services/${service.id}/edit`} className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-muted hover:text-text">
                        Edit
                      </Link>
                      <Link href={`/admin/services/${service.id}/delete`} className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft">
                        Delete
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5">
          <EmptyState
            title="No design services yet"
            body="Add the services you offer — customers see each one as a page with an enquiry form."
            action={<ButtonLink href="/admin/services/new">Add your first service</ButtonLink>}
          />
        </div>
      )}
    </div>
  );
}
