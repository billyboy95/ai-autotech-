import { randomUUID } from "node:crypto";
import { PublicPageShell } from "@/components/public-page-shell";
import { ServiceEnquiryForm } from "@/components/services/enquiry-form";
import { OFFER_PACKAGES, OFFER_SERVICES } from "@/lib/brand/catalog";
import { BUSINESS_EMAIL } from "@/lib/brand/contact";
import { packageWhatsAppHref } from "@/lib/brand/whatsapp";
import { packagePriceLabel, SERVICE_PACKAGES } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export default function ServicesPage() {
  return (
    <PublicPageShell
      title="Services"
      description="Website, app, and marketing packages at confirmed prices, excluding VAT. From-prices are the quote starting amount."
      sourcePage="services"
      items={[
        ...OFFER_SERVICES.filter((item) => item.detail).map((item) => ({
          title: item.name,
          detail: item.detail,
        })),
        { title: "AI AutoTech Upgrade Path" },
        ...OFFER_PACKAGES.map((item) => ({
          title: item.name,
          detail: item.features.join(", "),
          href: packageWhatsAppHref(item.name),
          hrefLabel: item.asksForPricing ? "WhatsApp for details and pricing" : "WhatsApp",
        })),
      ]}
    >
      <section className="mx-auto grid max-w-7xl gap-6 px-4 pb-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-6">
        <div className="rounded-md border border-slate-200 bg-white p-5">
          <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">Website, app, and marketing quotes</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            The form saves a lead and a quote in the CRM. Accepting the quote opens a PayFast once-off checkout for the starting amount. Prices exclude VAT.
          </p>
          <ul className="mt-4 grid gap-4">
            {SERVICE_PACKAGES.map((item) => (
              <li key={item.code}>
                <p className="text-sm font-semibold text-[#0B1F3A]">
                  {item.name} · {packagePriceLabel(item)}
                </p>
                <ul className="mt-1 list-disc pl-5 text-sm leading-6 text-slate-700">
                  {item.scope.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate-700">
            Email <a className="font-semibold" href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a>
          </p>
        </div>
        <div className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
          <ServiceEnquiryForm requestId={randomUUID()} />
        </div>
      </section>
    </PublicPageShell>
  );
}
