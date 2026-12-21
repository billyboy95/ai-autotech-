/**
 * Phase 1 modules should pass every business query through this helper so a
 * lead, deal, message, template, or campaign never leaves its workspace.
 * Agency staff reach a client org only after access.ts has allowed that org id.
 */
export function scopeToOrg<T extends { eq: (column: string, value: string) => T }>(query: T, orgId: string) {
  return query.eq("org_id", orgId);
}

import type { WorkspaceResolution } from "./types";

const REAL_ORG_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Only pass the active organization validated by session and memberships. */
export function commandCentreOrgId(tenant: WorkspaceResolution): string | null {
  return tenant.mode === "member" && tenant.scoped && !tenant.requiresLogin && tenant.role &&
    tenant.workspaces.some((option) => option.slug === tenant.active.slug) && REAL_ORG_ID.test(tenant.active.id)
    ? tenant.active.id
    : null;
}
