import assert from "node:assert/strict";
import test from "node:test";
import { expandAccessibleOrgs, roleForOrg } from "./access";
import { previewWorkspaces } from "./blueprints";
import type { Membership, WorkspaceSummary } from "./types";

const [agency, eastc] = previewWorkspaces();
const outsider: WorkspaceSummary = {
  ...eastc,
  id: "other-client",
  slug: "other-client",
  name: "Other School",
  parentId: "other-agency",
};
const otherAgency: WorkspaceSummary = {
  ...agency,
  id: "other-agency",
  slug: "other-agency",
  name: "Other Agency",
};
const orgs = [agency, eastc, otherAgency, outsider];

test("agency owner can open the agency and its child workspaces only", () => {
  const memberships: Membership[] = [{ userId: "owner", orgId: agency.id, role: "agency_owner" }];
  const allowed = expandAccessibleOrgs(orgs, memberships).map((org) => org.slug);
  assert.deepEqual(allowed, ["ai-autotech", "eastc"]);
  assert.equal(roleForOrg(eastc, memberships, orgs), "agency_owner");
});

test("client user cannot see another organisation", () => {
  const memberships: Membership[] = [{ userId: "student-admin", orgId: eastc.id, role: "client_user" }];
  const allowed = expandAccessibleOrgs(orgs, memberships).map((org) => org.slug);
  assert.deepEqual(allowed, ["eastc"]);
  assert.equal(roleForOrg(agency, memberships, orgs), null);
  assert.equal(roleForOrg(outsider, memberships, orgs), null);
});

test("restricted agency staff see only the listed client workspaces", () => {
  const zentrix = previewWorkspaces()[2];
  const memberships: Membership[] = [{
    userId: "staff",
    orgId: agency.id,
    role: "agency_staff",
    restrictedOrgIds: [eastc.id],
  }];
  const allowed = expandAccessibleOrgs([agency, eastc, zentrix], memberships).map((org) => org.slug);
  assert.deepEqual(allowed, ["ai-autotech", "eastc"]);
});

test("agency staff do not inherit a different agency's clients", () => {
  const memberships: Membership[] = [{ userId: "staff", orgId: agency.id, role: "agency_staff" }];
  const allowed = expandAccessibleOrgs(orgs, memberships).map((org) => org.slug);
  assert.equal(allowed.includes("other-client"), false);
  assert.equal(allowed.includes("eastc"), true);
});

import { createClient } from "@supabase/supabase-js";
import { loadSupabaseWorkspace } from "@/lib/automation/persist";
import { commandCentreOrgId } from "./scope";
import type { WorkspaceResolution } from "./types";

test("command centre chooses only a real, reachable active workspace", () => {
  const first = { ...agency, id: "00000000-0000-4000-8000-000000000001" };
  const second = { ...eastc, id: "00000000-0000-4000-8000-000000000002" };
  const resolution = {
    mode: "member", scoped: true, requiresLogin: false, role: "agency_owner",
    active: first, workspaces: [first, second],
  } as WorkspaceResolution;
  assert.equal(commandCentreOrgId(resolution), first.id);
  assert.equal(commandCentreOrgId({ ...resolution, active: second }), second.id);
  assert.equal(commandCentreOrgId({ ...resolution, requiresLogin: true }), null);
  assert.equal(commandCentreOrgId({ ...resolution, role: null }), null);
  assert.equal(commandCentreOrgId({ ...resolution, workspaces: [first], active: second }), null);
  assert.equal(commandCentreOrgId({ ...resolution, active: agency }), null);
});

test("switching workspaces scopes every automation read before results are returned", async () => {
  const seen: string[] = [];
  const orgs = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
  const client = createClient("https://synthetic.example.invalid", "synthetic", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => {
      const url = new URL(String(input));
      const org = url.searchParams.get("org_id")?.replace(/^eq\./, "") ?? "";
      seen.push(org);
      const data = url.pathname.endsWith("/crm_leads") ? [{ id: org, org_id: org, name: "Fictional" }] : [];
      return Response.json(data);
    } },
  });
  for (const org of orgs) {
    seen.length = 0;
    const next = await loadSupabaseWorkspace(client, org);
    assert.deepEqual(next.state.leads.map((lead) => lead.id), [org]);
    assert.equal(seen.length, 13);
    assert.ok(seen.every((value) => value === org));
  }
});
