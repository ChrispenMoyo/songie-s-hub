import { countMedia, countUnusedMedia, listMedia } from "@/lib/server/media";
import { deleteMediaAction, updateMediaAltAction, uploadMediaAction } from "@/app/admin/actions";
import { ButtonLink, EmptyState } from "@/components/ui";
import { ImageIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ uploaded?: string; error?: string; page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(Number(params.page ?? "1") || 1, 1);
  const perPage = 24;
  const total = await countMedia();
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const items = await listMedia(perPage, (page - 1) * perPage);
  const unused = await countUnusedMedia();

  return (
    <div>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Media library</h1>
        <p className="mt-1 text-sm text-text-muted">
          {total} image{total === 1 ? "" : "s"} stored. Images stay available even after being
          removed from a product, so you can reuse them.
        </p>
      </div>

      {params.uploaded && (
        <p role="status" className="mt-4 rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          {params.uploaded} image(s) uploaded.
        </p>
      )}
      {params.error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-4 py-2.5 text-sm font-medium text-danger">
          {params.error}
        </p>
      )}
      {unused > 0 && (
        <p className="mt-4 rounded-lg bg-primary-soft/60 px-4 py-2.5 text-sm text-primary-strong">
          {unused} image{unused === 1 ? " is" : "s are"} not used anywhere — you can delete{" "}
          {unused === 1 ? "it" : "them"} below to free space.
        </p>
      )}

      {/* Upload */}
      <form
        action={uploadMediaAction}
        className="mt-5 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)"
      >
        <label htmlFor="altText" className="block text-sm font-semibold text-primary-strong">
          Alt text for the upload(s)
        </label>
        <input
          id="altText"
          name="altText"
          type="text"
          maxLength={300}
          placeholder="Describe what the image shows"
          className="mt-1.5 w-full max-w-md rounded-lg border border-border px-3.5 py-2.5 text-sm hover:border-muted focus:border-primary focus:outline-none"
        />
        <input
          type="file"
          name="files"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          aria-label="Choose images to upload"
          className="mt-3 block w-full text-sm text-text-muted file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-strong hover:file:bg-primary-soft-hover"
        />
        <button type="submit" className="mt-3 min-h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-strong">
          Upload
        </button>
      </form>

      {items.length > 0 ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id} className="rounded-(--radius-card) border border-border bg-surface p-3 shadow-(--shadow-card)">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/media/${item.storageKey}`}
                alt={item.altText || ""}
                className="h-36 w-full rounded-lg bg-surface-muted object-contain"
                loading="lazy"
              />
              <p className="mt-2 truncate text-xs text-text-muted" title={item.originalFileName ?? undefined}>
                {item.width}×{item.height} · {(item.sizeBytes / 1024).toFixed(0)} KB
              </p>
              <form action={updateMediaAltAction} className="mt-2 flex gap-1.5">
                <input type="hidden" name="id" value={item.id} />
                <input
                  name="altText"
                  defaultValue={item.altText}
                  placeholder="Alt text"
                  aria-label={`Alt text for image ${item.id}`}
                  className="min-w-0 flex-1 rounded-lg border border-border px-2.5 py-1.5 text-xs hover:border-muted focus:border-primary focus:outline-none"
                />
                <button type="submit" className="min-h-9 rounded-lg bg-primary-soft px-2.5 text-xs font-semibold text-primary-strong hover:bg-primary-soft-hover">
                  Save
                </button>
              </form>
              {/* Two-step, JS-free confirmation so a stray click cannot
                  delete a stored image. */}
              <details className="mt-1.5">
                <summary className="min-h-8 cursor-pointer list-none rounded-lg border border-danger/30 px-2 py-1.5 text-center text-xs font-semibold text-danger hover:bg-danger-soft">
                  Delete from library…
                </summary>
                <form action={deleteMediaAction} className="mt-1.5 rounded-lg border border-danger/30 bg-danger-soft/50 p-2">
                  <input type="hidden" name="id" value={item.id} />
                  <p className="mb-1.5 text-[0.7rem] leading-snug text-danger">
                    Delete this stored image permanently? Only possible when nothing uses it.
                  </p>
                  <button type="submit" className="min-h-8 w-full rounded-lg bg-danger px-2 text-xs font-semibold text-white hover:bg-danger/90">
                    Yes, delete permanently
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6">
          <EmptyState
            icon={<ImageIcon size={30} />}
            title="No images yet"
            body="Upload product photos here, or upload directly while editing a product."
            action={<ButtonLink href="/admin/products/new">Add a product</ButtonLink>}
          />
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-6 flex justify-center gap-2">
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((candidate) => (
            <a
              key={candidate}
              href={`/admin/media?page=${candidate}`}
              aria-current={candidate === page ? "page" : undefined}
              className={`min-w-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold ${
                candidate === page ? "border-primary bg-primary text-white" : "border-border text-text hover:border-muted"
              }`}
            >
              {candidate}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
