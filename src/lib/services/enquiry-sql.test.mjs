import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

import { randomBytes, randomUUID } from "node:crypto";
import { matchingQuoteToken, serviceEnquiryIds } from "./enquiry-replay.mjs";

function migration(name) {
  return readFileSync(new URL(`../../../supabase/migrations/${name}`, import.meta.url), "utf8");
}

async function apply(db) {
  await db.exec(`
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then
        create role authenticated nologin;
      end if;
      if not exists (select 1 from pg_roles where rolname = 'anon') then
        create role anon nologin;
      end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then
        create role service_role nologin;
      end if;
    end
    $$;
  `);
  for (const name of [
    "20260903000000_company_crm.sql",
    "20260926160000_crm_automation.sql",
    "20260926183000_outbound_channels.sql",
    "20260926200000_send_compliance.sql",
    "20260925000000_audit_leads.sql",
    "20260926160000_agency_tenancy.sql",
    "20260926200000_phase2a_access.sql",
    "20261015120000_org_scope_phase1_tables.sql",
    "20261015140000_phase2b_channels_popia.sql",
    "20261016120000_phase2c_snapshots.sql",
    "20261017120000_phase2d_workflows.sql",
    "20261018120000_phase2e_inbox.sql",
    "20261021120000_phase3a_conversation_ai.sql",
    "20261022120000_phase3b_calendars.sql",
    "20261112120000_phase5p_sales_funnel.sql",
    "20261115120000_income_streams.sql",
  ]) {
    await db.exec(migration(name));
  }
}


test("existing private RPC is atomic and scoped replay only returns an exact match", async () => {
  const db = new PGlite();
  try {
    await apply(db);
    const org = (await db.query("select id from public.organizations where slug='ai-autotech'")).rows[0]?.id;
    assert.ok(org);
    const nonce = randomUUID();
    const ids = serviceEnquiryIds(nonce, org);
    assert.deepEqual(ids, serviceEnquiryIds(nonce.toUpperCase(), org.toUpperCase()));
    assert.equal(serviceEnquiryIds("bad nonce", org), null);
    assert.equal(serviceEnquiryIds(nonce, null), null);
    assert.notDeepEqual(ids, serviceEnquiryIds(nonce, randomUUID()));
    assert.notDeepEqual(ids, serviceEnquiryIds(randomUUID(), org));
    const request = { org_id: org, id: ids.quoteId, lead_id: ids.leadId,
      package_code: "website_starter", contact_name: "QA Synthetic", email: "enquiry@example.invalid",
      phone: "", company: "Fictional business", message: "QA only" };
    const query = "select public.create_service_enquiry($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as result";
    const run = async (r) => (await db.query(query, [r.org_id, r.lead_id, r.id,
      randomBytes(32).toString("hex"), r.package_code, r.contact_name, r.email, r.phone, r.company, r.message])).rows[0].result;
    await db.exec("set role anon");
    await assert.rejects(run(request), /permission denied/);
    await db.exec("reset role; set role service_role");
    const first = await run(request);
    assert.equal(first.ok, true);
    assert.equal(first.sent, false);
    assert.equal(first.charged, false);
    await assert.rejects(run(request), { code: "23505" });
    await assert.rejects(run({ ...request, message: "Different enquiry" }), { code: "23505" });
    const lateLead = serviceEnquiryIds(randomUUID(), org).leadId;
    await assert.rejects(run({ ...request, lead_id: lateLead }), { code: "23505" });
    await db.exec("reset role");
    const { rows } = await db.query("select * from public.service_quotes where org_id=$1 and id=$2 and lead_id=$3",
      [org, request.id, request.lead_id]);
    assert.equal(rows.length, 1);
    assert.equal(matchingQuoteToken(rows[0],request), first.token);
    for (const field of Object.keys(request)) {
      assert.equal(matchingQuoteToken(rows[0],{ ...request, [field]: "different" }), null, field);
    }
    assert.equal(matchingQuoteToken({ ...rows[0], accept_token: "invalid" },request), null);
    const count = async (table) => Number((await db.query(
      `select count(*) from public.${table} where org_id=$1 and email=$2`, [org,request.email])).rows[0].count);
    assert.equal(await count("crm_leads"), 1, "quote collision rolled back the inserted lead");
    assert.equal(await count("service_quotes"), 1);
    await db.exec("set role service_role");
    const fresh = serviceEnquiryIds(randomUUID(), org);
    const second = await run({ ...request, id: fresh.quoteId, lead_id: fresh.leadId });
    assert.equal(second.ok, true);
    assert.notEqual(second.token, first.token);
    await db.exec("reset role");
    assert.equal(await count("crm_leads"), 2);
    assert.equal(await count("service_quotes"), 2);
  } finally {
    await db.close();
  }
});
