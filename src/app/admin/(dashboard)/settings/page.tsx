import { saveSettingsAction } from "@/app/admin/actions";
import { getStoreSettings } from "@/lib/server/settings";
import { getDb } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { inputClasses, labelClasses } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const settings = await getStoreSettings();

  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("err_") && typeof value === "string") errors[key.slice(4)] = value;
  }

  const logoKey = settings.logoMediaId
    ? (
        await getDb()
          .select({ key: media.storageKey })
          .from(media)
          .where(eq(media.id, settings.logoMediaId))
      )[0]?.key
    : null;
  const faviconKey = settings.faviconMediaId
    ? (
        await getDb()
          .select({ key: media.storageKey })
          .from(media)
          .where(eq(media.id, settings.faviconMediaId))
      )[0]?.key
    : null;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Store settings</h1>
      <p className="mt-1 text-sm text-text-muted">
        These details appear across the storefront — including the WhatsApp number every order is
        sent to.
      </p>

      {query.saved && (
        <p role="status" className="mt-4 rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          Settings saved.
        </p>
      )}
      {errors._form && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-4 py-2.5 text-sm font-medium text-danger">
          {errors._form}
        </p>
      )}

      <form action={saveSettingsAction} className="mt-6 space-y-6">
        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Identity</legend>
          <div className="space-y-4">
            <div>
              <label htmlFor="storeName" className={labelClasses}>
                Store name
              </label>
              <input id="storeName" name="storeName" defaultValue={settings.storeName} required maxLength={60} className={`${inputClasses} mt-1.5`} />
              {errors.storeName && <p role="alert" className="mt-1 text-sm text-danger">{errors.storeName}</p>}
            </div>
            <div>
              <label htmlFor="tagline" className={labelClasses}>
                Tagline <span className="font-normal text-text-muted">(optional)</span>
              </label>
              <input id="tagline" name="tagline" defaultValue={settings.tagline} maxLength={120} className={`${inputClasses} mt-1.5`} />
            </div>
            <div>
              <label htmlFor="shortDescription" className={labelClasses}>
                Short description
              </label>
              <textarea id="shortDescription" name="shortDescription" rows={3} maxLength={300} defaultValue={settings.shortDescription} className={`${inputClasses} mt-1.5`} />
              <p className="mt-1 text-xs text-text-muted">Shown in the footer and about page.</p>
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Orders &amp; currency</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="whatsappNumber" className={labelClasses}>
                WhatsApp number
              </label>
              <input
                id="whatsappNumber"
                name="whatsappNumber"
                defaultValue={settings.whatsappNumber}
                required
                inputMode="tel"
                className={`${inputClasses} mt-1.5`}
              />
              <p className="mt-1 text-xs text-text-muted">Full international format, e.g. +263772455824. Every “order on WhatsApp” button uses this.</p>
              {errors.whatsappNumber && <p role="alert" className="mt-1 text-sm text-danger">{errors.whatsappNumber}</p>}
            </div>
            <div>
              <label htmlFor="currency" className={labelClasses}>
                Currency code
              </label>
              <input id="currency" name="currency" defaultValue={settings.currency} required maxLength={3} className={`${inputClasses} mt-1.5 uppercase`} />
              <p className="mt-1 text-xs text-text-muted">3-letter code, e.g. USD. Existing products keep their own currency.</p>
              {errors.currency && <p role="alert" className="mt-1 text-sm text-danger">{errors.currency}</p>}
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Announcement bar</legend>
          <label className="flex items-start gap-2.5 text-sm text-text">
            <input type="checkbox" name="announcementEnabled" defaultChecked={settings.announcement.enabled} className="mt-0.5 h-4 w-4 accent-[#142b4a]" />
            <span>
              <span className="font-semibold text-text">Show announcement</span>
              <span className="block text-xs text-text-muted">A slim message above the header — e.g. a seasonal note.</span>
            </span>
          </label>
          <div className="mt-3">
            <label htmlFor="announcementText" className={labelClasses}>
              Announcement text
            </label>
            <input id="announcementText" name="announcementText" defaultValue={settings.announcement.text} maxLength={160} className={`${inputClasses} mt-1.5`} />
          </div>
        </fieldset>

        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Contact &amp; social</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contactEmail" className={labelClasses}>
                Contact email <span className="font-normal text-text-muted">(optional)</span>
              </label>
              <input id="contactEmail" name="contactEmail" type="email" defaultValue={settings.contactEmail ?? ""} className={`${inputClasses} mt-1.5`} />
              {errors.contactEmail && <p role="alert" className="mt-1 text-sm text-danger">{errors.contactEmail}</p>}
            </div>
            <div>
              <label htmlFor="instagramUrl" className={labelClasses}>
                Instagram URL <span className="font-normal text-text-muted">(optional)</span>
              </label>
              <input id="instagramUrl" name="instagramUrl" type="url" defaultValue={settings.instagramUrl ?? ""} placeholder="https://instagram.com/…" className={`${inputClasses} mt-1.5`} />
              {errors.instagramUrl && <p role="alert" className="mt-1 text-sm text-danger">{errors.instagramUrl}</p>}
            </div>
            <div>
              <label htmlFor="facebookUrl" className={labelClasses}>
                Facebook URL <span className="font-normal text-text-muted">(optional)</span>
              </label>
              <input id="facebookUrl" name="facebookUrl" type="url" defaultValue={settings.facebookUrl ?? ""} placeholder="https://facebook.com/…" className={`${inputClasses} mt-1.5`} />
              {errors.facebookUrl && <p role="alert" className="mt-1 text-sm text-danger">{errors.facebookUrl}</p>}
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Branding</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className={labelClasses}>Logo {logoKey && <span className="font-normal text-text-muted">(currently set)</span>}</p>
              {logoKey && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/media/${logoKey}`} alt="Current logo" className="mt-2 h-14 rounded-lg border border-border bg-surface-muted object-contain p-1" />
              )}
              <input
                type="file"
                name="logo"
                accept="image/*"
                aria-label="Upload logo"
                className="mt-2 block w-full text-xs text-text-muted file:mr-2 file:min-h-9 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-strong"
              />
            </div>
            <div>
              <p className={labelClasses}>Favicon {faviconKey && <span className="font-normal text-text-muted">(currently set)</span>}</p>
              {faviconKey && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/media/${faviconKey}`} alt="Current favicon" className="mt-2 h-10 w-10 rounded-lg border border-border bg-surface-muted object-contain p-0.5" />
              )}
              <input
                type="file"
                name="favicon"
                accept="image/*"
                aria-label="Upload favicon"
                className="mt-2 block w-full text-xs text-text-muted file:mr-2 file:min-h-9 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-strong"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Search engine defaults</legend>
          <div className="space-y-4">
            <div>
              <label htmlFor="seoTitle" className={labelClasses}>
                Default meta title
              </label>
              <input id="seoTitle" name="seoTitle" defaultValue={settings.seo.defaultTitle} maxLength={70} className={`${inputClasses} mt-1.5`} />
              {errors["seo.defaultTitle"] && <p role="alert" className="mt-1 text-sm text-danger">{errors["seo.defaultTitle"]}</p>}
            </div>
            <div>
              <label htmlFor="seoDescription" className={labelClasses}>
                Default meta description
              </label>
              <textarea id="seoDescription" name="seoDescription" rows={3} maxLength={200} defaultValue={settings.seo.defaultDescription} className={`${inputClasses} mt-1.5`} />
              {errors["seo.defaultDescription"] && <p role="alert" className="mt-1 text-sm text-danger">{errors["seo.defaultDescription"]}</p>}
            </div>
          </div>
        </fieldset>

        <button type="submit" className="min-h-12 w-full rounded-lg bg-primary font-semibold text-white hover:bg-primary-strong sm:w-auto sm:px-8">
          Save settings
        </button>
      </form>
    </div>
  );
}
