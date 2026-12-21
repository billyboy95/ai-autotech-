import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const cmd = process.argv[2];
if (cmd === 'env') {
  const data = JSON.parse(readFileSync(join(process.env.RUNNER_TEMP, 'aios-local-status.json'), 'utf8'));
  assert.match(data.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):54321$/);
  assert(data.ANON_KEY && data.SERVICE_ROLE_KEY);
  // Mask the disposable keys without placing anything in repository files.
  process.stderr.write(`::add-mask::${data.ANON_KEY}\n::add-mask::${data.SERVICE_ROLE_KEY}\n`);
  process.stdout.write(`NEXT_PUBLIC_SUPABASE_URL=${data.API_URL}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${data.ANON_KEY}\nSUPABASE_SERVICE_ROLE_KEY=${data.SERVICE_ROLE_KEY}\n`);
} else if (cmd === 'schema') {
  const path = process.argv[3];
  for (const file of [
    '20260903000000_company_crm.sql',
    '20260925000000_audit_leads.sql',
    '20260925120000_contact_leads.sql',
    '20260926160000_crm_automation.sql',
    '20260926183000_outbound_channels.sql',
    '20260926200000_send_compliance.sql',
    '20260926160000_agency_tenancy.sql',
    '20260926180000_zentrix_shopify.sql',
    '20260926200000_phase2a_access.sql',
    '20260926210000_agency_brand_offers.sql',
    '20261015120000_org_scope_phase1_tables.sql',
    '20261015140000_phase2b_channels_popia.sql',
    '20261016120000_phase2c_snapshots.sql',
    '20261115120000_income_streams.sql',
  ]) process.stdout.write(readFileSync(join(path,file), 'utf8') + '\n');
  for (const file of readdirSync(path).filter(f => /^\d{14}_(service_enquiry_idempotency|staff_quotes?)\.sql$/.test(f)).sort()) {
    process.stdout.write(readFileSync(join(path,file), 'utf8') + '\n');
  }
  process.stdout.write("notify pgrst, 'reload schema';\n");
} else if (cmd === 'test') {
  const { chromium } = await import('playwright');
  const { createClient } = await import('@supabase/supabase-js');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  assert.match(url, /^http:\/\/(127\.0\.0\.1|localhost):54321$/);
  const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const id = randomUUID().slice(0,8);
  const password = randomUUID();
  const owner = 'qa-owner@example.invalid';
  const client = 'qa-client@example.invalid';
  async function data(query) {
    const r = await query;
    if (r.error) throw new Error(r.error.message);
    return r.data;
  }
  const agency = await data(svc.from('organizations').select('id').eq('slug','ai-autotech').single());
  const child = await data(svc.from('organizations').insert({
    name: 'QA fictional workspace', slug: `qa-${id}`, org_type: 'client',
    parent_id: agency.id, form_key: `qa-${id}`
  }).select('id,slug').single());
  for (const [email, org_id, role] of [[owner,agency.id,'agency_owner'],[client,child.id,'client_user']]) {
    const user = await data(svc.auth.admin.createUser({email,password,email_confirm:true}));
    await data(svc.from('memberships').insert({user_id:user.user.id,org_id,role}));
  }
  const staffLeadId = `stage-${id}`;
  const isolatedLeadId = `other-${id}`;
  await data(svc.from('crm_leads').insert([
    {id:staffLeadId,org_id:agency.id,name:'Fictional staff quote lead',email:`staff-lead-${id}@example.invalid`,company:'Test Shop',phone:'000',stage:'New',notes:'Test only',ord:1},
    {id:isolatedLeadId,org_id:child.id,name:'Fictional client lead',email:`client-lead-${id}@example.invalid`,company:'Test Client',phone:'000',stage:'New',notes:'Test only',ord:2},
  ]));
  const browser = await chromium.launch();
  let passed=0;
  const app = 'http://localhost:3000';
  const first = `Test Person ${id}`;
  const email = `qa-enquiry-${id}@example.invalid`;
  const allowed = new Set(['localhost:3000','127.0.0.1:54321','localhost:54321']);
  const check = (s) => console.log(`PASS ${++passed}: ${s}`);
  async function view(viewport) {
    const cx=await browser.newContext({ viewport });
    await cx.route('**/*', route => allowed.has(new URL(route.request().url()).host) ? route.continue() : route.abort());
    return cx.newPage();
  }
  async function login(page,user) {
    await page.goto(app+'/login?next=%2Fcommand-centre');
    const f=page.locator('form').filter({has:page.locator('input[name=password]')});
    await f.locator('input[name=email]').fill(user);
    await f.locator('input[name=password]').fill(password);
    await f.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.waitForURL('**/command-centre**');
  }
  async function submit(page) {
    await page.locator('select[name=package_code]').selectOption('website_starter');
    await page.locator('input[name=full_name]').fill(first);
    await page.locator('input[name=email]').fill(email);
    await page.getByRole('button',{name:'Request a quote'}).click();
    const quote = page.locator('a[href^="/quotes/"]');
    await quote.waitFor();
    return quote.getAttribute('href');
  }
  try {
    const anon = await view({width:390,height:844});
    await anon.goto(app+'/command-centre');
    assert.equal(new URL(anon.url()).pathname,'/login');
    check('signed-out visitor is redirected');
    await anon.goto(app+'/services');
    const requests=[];
    anon.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/services')requests.push(r);});
    const quote = await submit(anon);
    check('service form returns a saved quote');
    const q = await data(svc.from('service_quotes').select('id,org_id,lead_id').eq('email',email).single());
    assert.equal(q.org_id,agency.id);
    const lead = await data(svc.from('crm_leads').select('id').eq('id',q.lead_id).eq('org_id',agency.id).single());
    assert.equal(lead.id,q.lead_id);
    check('one quote is linked to a CRM lead in the correct workspace');
    await anon.goto(app+quote);
    await anon.getByText(first,{exact:false}).waitFor();
    await anon.reload();
    await anon.getByText(first,{exact:false}).waitFor();
    check('customer quote survives refresh on phone-width browser');
    const fresh = await view({width:390,height:844});
    await fresh.goto(app+quote);
    await fresh.getByText(first,{exact:false}).waitFor();
    await fresh.goto(app+"/quotes/"+"0".repeat(64));
    assert.equal(await fresh.getByText(first,{exact:false}).count(),0);
    check("fresh session opens its own quote; unknown token does not expose it");
    const desktop = await view({width:1440,height:900});
    await login(desktop,owner);
    const switcher=desktop.getByRole('combobox',{name:'Select workspace'});
    await switcher.waitFor();
    assert.equal(await switcher.inputValue(),'ai-autotech');
    check('owner signs into default workspace');
    await switcher.selectOption(child.slug);
    await desktop.waitForURL(`**/command-centre?org=${child.slug}`);
    assert.equal(await switcher.inputValue(),child.slug);
    await desktop.goto(app+`/command-centre/leads/${isolatedLeadId}`);
    await desktop.getByText('Fictional client lead',{exact:true}).first().waitFor();
    await desktop.goto(app+`/command-centre/leads/${staffLeadId}`);
    assert.equal(await desktop.getByText('Fictional staff quote lead',{exact:true}).count(),0);
    check('owner workspace switch changes the visible CRM data');
    const staff = await view({width:1440,height:900});
    await login(staff,owner);
    const staffPath=`/command-centre/leads/${staffLeadId}`;
    await staff.goto(app+staffPath);
    await staff.getByRole('heading',{name:'Service quotes'}).waitFor();
    await staff.locator('select[name=package_code]').selectOption('website_starter');
    await staff.getByRole('button',{name:'Save quote',exact:true}).click();
    await staff.getByText('Quote saved. Nothing was sent or charged.').waitFor();
    await staff.goto(app+staffPath);
    await staff.getByText(/Website.* · /i).waitFor();
    const staffQuote = await data(svc.from('service_quotes').select('id').eq('lead_id',staffLeadId).eq('org_id',agency.id).single());
    assert(staffQuote.id);
    check('authorized staff saves and reopens a quote for an existing CRM lead');
    const phone = await view({width:390,height:844});
    await login(phone,client);
    const only=phone.getByRole('combobox',{name:'Select workspace'});
    assert.equal(await only.inputValue(),child.slug);
    assert.deepEqual(await only.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),[child.slug]);
    check('client signs into only their workspace on phone-width browser');
    const own = await phone.goto(app+`/command-centre/leads/${isolatedLeadId}`);
    assert.equal(own.status(),200);
    await phone.getByText('Fictional client lead',{exact:true}).first().waitFor();
    await phone.goto(app+staffPath);
    assert.equal(await phone.getByRole('heading',{name:'Service quotes'}).count(),0);
    assert.equal(await phone.getByText('Fictional staff quote lead',{exact:true}).count(),0);
    check('client sees their lead but not an agency lead in the interface');
    const clientDb=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false}});
    await data(clientDb.auth.signInWithPassword({email:client,password}));
    const rows = await data(clientDb.from('service_quotes').select('id').eq('id',q.id));
    assert.equal(rows.length,0);
    check('client cannot read the agency quote');
    const edit = await clientDb.from('service_quotes').update({status:'requested'}).eq('id',q.id).select('id');
    assert(edit.error || edit.data.length===0);
    check('client cannot update the agency quote');
    // Repeat the same test-form submission, using exactly the original body.
    assert.equal(requests.length,1);
    const req=requests[0];
    const raw=req.postDataBuffer();
    assert(raw);
    const headers=await req.allHeaders();
    for(const h of ['content-length','host','connection','transfer-encoding','accept-encoding','cookie']) delete headers[h];
    const n1=(await data(svc.from('service_quotes').select('id').eq('email',email))).length;
    const response=await anon.request.post(req.url(),{headers,data:raw});
    assert.equal(response.ok(),true);
    const n2=(await data(svc.from('service_quotes').select('id').eq('email',email))).length;
    assert.equal(n2,n1,'identical service POST must not create another quote');
    assert.equal(n2,1);
    const leads = await data(svc.from('crm_leads').select('id').eq('org_id',agency.id).eq('email',email));
    assert.equal(leads.length,1,'identical service POST must not create another lead');
    check('identical service POST cannot create a duplicate quote');
    assert(passed>=10);
    console.log(`PASS: ${passed} isolated staging checks`);
  } finally { await browser.close(); }
} else throw new Error('Specify env, schema, or test');
