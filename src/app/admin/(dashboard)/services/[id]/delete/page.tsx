import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceById } from "@/lib/server/services";
import { deleteServiceAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function DeleteServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const serviceId = Number(id);
  if (!Number.isInteger(serviceId) || serviceId <= 0) notFound();

  const service = await getServiceById(serviceId);
  if (!service) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-extrabold tracking-tight text-danger">Delete service</h1>
      <div className="mt-5 rounded-(--radius-card) border border-danger/30 bg-danger-soft/50 p-5">
        <p className="text-sm leading-relaxed text-text">
          You are about to permanently delete the design service{" "}
          <strong className="text-primary-strong">{service.name}</strong>, including its portfolio
          images. This cannot be undone.
        </p>
        <p className="mt-3 text-sm text-text-muted">
          To temporarily take it off the site, untick “Active” in the service settings instead.
        </p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <form action={deleteServiceAction}>
          <input type="hidden" name="id" value={service.id} />
          <button type="submit" className="min-h-11 rounded-lg bg-danger px-5 font-semibold text-white hover:bg-danger/90">
            Yes, delete permanently
          </button>
        </form>
        <Link
          href={`/admin/services/${service.id}/edit`}
          className="flex min-h-11 items-center rounded-lg border border-border px-5 text-sm font-semibold text-text hover:border-muted"
        >
          Keep it and go back
        </Link>
      </div>
    </div>
  );
}
