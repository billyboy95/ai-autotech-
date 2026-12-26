import { createHash } from "node:crypto";
import { isAgencyRole, type WorkspaceResolution } from "@/lib/tenant/types";

export function staffQuoteOrg(tenant: WorkspaceResolution) {
  if (tenant.mode !== "member" || tenant.requiresLogin || !tenant.scoped ||
      !tenant.userEmail || !tenant.role || !isAgencyRole(tenant.role)) return null;
  return tenant.active.id;
}

export function staffQuoteId(orgId: string, leadId: string) {
  const hex = createHash("sha256").update(JSON.stringify(["staff-quote-v1", orgId, leadId])).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), "8" + hex.slice(13, 16),
    "8" + hex.slice(17, 20), hex.slice(20, 32)].join("-");
}
