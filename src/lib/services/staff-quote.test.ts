import assert from "node:assert/strict";
import test from "node:test";
import { staffQuoteId, staffQuoteOrg } from "./staff-quote";
import type { WorkspaceResolution } from "@/lib/tenant/types";

const org = "00000000-0000-4000-8000-000000000123";
const resolution = {
  mode: "member", active: { id: org }, scoped: true, requiresLogin: false,
  userEmail: "synthetic@example.invalid", role: "agency_staff",
} as WorkspaceResolution;

test("quote writes require authenticated agency staff scoped to selected workspace", () => {
  assert.equal(staffQuoteOrg(resolution), org);
  assert.equal(staffQuoteOrg({ ...resolution, role: "agency_owner" }), org);
  for (const variation of [
    { mode: "preview" }, { mode: "owner" }, { role: "client_user" },
    { role: null }, { userEmail: null }, { requiresLogin: true }, { scoped: false },
  ] as Partial<WorkspaceResolution>[]) {
    assert.equal(staffQuoteOrg({ ...resolution, ...variation }), null);
  }
});

test("staff quote identifiers are stable for retries and separated by workspace and lead", () => {
  const id = staffQuoteId(org,"synthetic");
  assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(id, staffQuoteId(org,"synthetic"));
  assert.notEqual(id, staffQuoteId(org,"synthetic-other"));
  assert.notEqual(id, staffQuoteId("00000000-0000-4000-8000-000000000124","synthetic"));
});
