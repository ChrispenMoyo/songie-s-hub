"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getStoreSettings } from "@/lib/server/settings";
import { saveDesignEnquiry } from "@/lib/server/enquiries";
import { getServiceById } from "@/lib/server/services";
import { buildDesignEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import { clientIp, ipRateLimit } from "@/lib/server/request";

const FIELDS = [
  { name: "designType", label: "Details" },
  { name: "context", label: "Event/business" },
  { name: "sizeFormat", label: "Preferred size/format" },
  { name: "deadline", label: "Deadline" },
  { name: "notes", label: "Notes" },
] as const;

/**
 * Design enquiry: builds the structured WhatsApp brief, stores the
 * enquiry draft for the owner, then hands off to WhatsApp.
 */
export async function sendDesignEnquiry(formData: FormData): Promise<void> {
  const headerList = await headers();
  const throttle = ipRateLimit(clientIp(headerList), "design-enquiry", 6, 10 * 60 * 1000);
  if (!throttle.ok) {
    redirect("/design-services?enquiry=throttled");
  }

  const serviceIdRaw = Number(formData.get("serviceId"));
  const service = Number.isInteger(serviceIdRaw) && serviceIdRaw > 0 ? await getServiceById(serviceIdRaw) : null;

  const serviceType = String(formData.get("serviceType") ?? "").trim().slice(0, 80);
  const serviceName = service?.name ?? (serviceType || "Custom design");

  const details = FIELDS.map((field) => ({
    label: field.label,
    value: String(formData.get(field.name) ?? "").trim().slice(0, 500),
  })).filter((detail) => detail.value !== "");

  if (details.length === 0 && !service) {
    redirect("/design-services?enquiry=empty");
  }

  const message = buildDesignEnquiryMessage({ serviceName, details });
  await saveDesignEnquiry({
    serviceId: service?.id ?? null,
    serviceName,
    details,
    whatsappMessage: message,
  });

  const settings = await getStoreSettings();
  redirect(whatsappUrl(settings.whatsappNumber, message));
}
