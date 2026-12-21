import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

import {randomBytes, randomUUID} from "node:crypto";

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
    "20261117120000_service_enquiry_idempotency.sql",
  ]) {
    await db.exec(migration(name));
  }
}


test("enquiry replay preserves one lead and one quote, rejects conflicts and allows new intents", async () => {
  const db = new PGlite();
  try {
    await apply(db);
    const org = (await db.query("select id from public.organizations where slug='ai-autotech'")).rows[0]?.id;
    assert.ok(org);
    const query = "select public.create_service_enquiry_once($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as result";
    const requestId = randomUUID();
    const values = (key, message = "QA only", pkg = "website_starter") =>
      [org, key, randomUUID(), randomUUID(), randomBytes(32).toString("hex"), pkg,
       "QA Synthetic", "enquiry@example.invalid", "", "Fictional business", message];
    await db.exec("set role anon");
    await assert.rejects(db.query(query, values(requestId)), /permission denied/);
    await db.exec("reset role; set role service_role");
    const run = async (...args) => (await db.query(query, values(...args))).rows[0].result;
    const first = await run(requestId);
    assert.equal(first.ok, true);
    assert.equal(first.sent, false);
    assert.equal(first.charged, false);
    assert.equal(first.token.length, 64);
    assert.deepEqual(await run(requestId), {ok:true, token:first.token, replayed:true});
    assert.deepEqual(await run(requestId, "Different enquiry"), {ok:false, code:"request_conflict"});
    const failed = randomUUID();
    assert.equal((await run(failed, "QA only", "missing-package")).ok, false);
    await db.exec("reset role");
    const count = async (table, filter) => Number((await db.query(
      `select count(*) from public.${table} where org_id=$1 and ${filter}`, [org])).rows[0].count);
    assert.equal(await count("crm_leads", "source='service_enquiry'"), 1);
    assert.equal(await count("service_quotes", "email='enquiry@example.invalid'"), 1);
    assert.equal(await count("service_enquiry_requests", "true"), 1);
    await db.exec("set role service_role");
    const second = await run(randomUUID());
    assert.equal(second.ok, true);
    assert.notEqual(second.token, first.token);
    await db.exec("reset role");
    assert.equal(await count("crm_leads", "source='service_enquiry'"), 2);
    assert.equal(await count("service_quotes", "email='enquiry@example.invalid'"), 2);
  } finally {
    await db.close();
  }
});
