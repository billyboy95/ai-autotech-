import type { ReactNode } from "react";
import type { Metadata } from "next";
import { resolveRequestBrand } from "@/lib/brand/request";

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

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
