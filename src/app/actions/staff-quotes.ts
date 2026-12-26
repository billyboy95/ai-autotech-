"use server";

import { redirect } from "next/navigation";
import { saveStaffQuote } from "@/server/workers/staff-quotes";

export async function createStaffQuote(leadId: string, formData: FormData) {
  const ok = await saveStaffQuote(leadId, String(formData.get("package_code") ?? ""));
  redirect(`/command-centre/leads/${encodeURIComponent(leadId)}?quote=${ok ? "saved" : "unavailable"}`);
}
