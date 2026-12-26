import { randomBytes } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeResolveWorkspace } from "@/lib/tenant/context";
import { staffQuoteId, staffQuoteOrg } from "@/lib/services/staff-quote";
import { servicePackage } from "@/lib/services/catalog";
import { serviceConfigured, withOrg } from "./with-org";

export async function saveStaffQuote(leadId: string, packageCode: string) {
  const orgId = staffQuoteOrg(await safeResolveWorkspace());
  if (!orgId || !serviceConfigured() || !leadId || leadId.length > 180 || !servicePackage(packageCode)) {
    return false;
  }
  const supabase = await createSupabaseServerClient();
  const lead = await supabase.from("crm_leads").select("name,email,phone,company")
    .eq("org_id", orgId).eq("id", leadId).maybeSingle();
  if (lead.error || !lead.data?.name || !String(lead.data.email ?? "").includes("@")) return false;
  const existing = await supabase.from("service_quotes").select("id")
    .eq("org_id", orgId).eq("lead_id", leadId).limit(1);
  if (existing.error) return false;
  if (existing.data.length) return true;
  const pack = await supabase.from("service_packages").select("code,price_cents")
    .eq("code", packageCode).eq("active", true).maybeSingle();
  if (pack.error || !pack.data || !Number.isSafeInteger(pack.data.price_cents) || pack.data.price_cents <= 0) return false;
  const id = staffQuoteId(orgId, leadId);
  const saved = await withOrg(orgId).from("service_quotes").insert({
    id, lead_id: leadId, package_code: pack.data.code, amount_cents: pack.data.price_cents,
    contact_name: lead.data.name, email: lead.data.email, phone: lead.data.phone ?? "",
    company: lead.data.company ?? "", status: "requested", sandbox: true,
    accept_token: randomBytes(32).toString("hex"),
  });
  if (!saved.error) return true;
  if (saved.error.code !== "23505") return false;
  const winner = await supabase.from("service_quotes").select("id")
    .eq("org_id", orgId).eq("lead_id", leadId).eq("id", id).maybeSingle();
  return !winner.error && Boolean(winner.data);
}
