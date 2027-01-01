import type { Metadata } from "next";
import { resolveRequestBrand } from "@/lib/brand/request";
import type { ReactNode } from "react";
import { requireCrmSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveRequestBrand();
  if (brand && !brand.showPlatformName) return {};
  return {
    title: {
      absolute: "AIATOS",
      template: "%s | AIATOS",
    },
  };
}

export default async function AgencyLayout({ children }: { children: ReactNode }) {
  await requireCrmSession("/agency");
  return children;
}
