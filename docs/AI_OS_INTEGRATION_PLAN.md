# AI AutoTech OS — Master integration plan
2026-12-07 — reconstructed from approved 6 December handover; original file unavailable.
Canonical repository: billyboy95/ai-autotech-. Preserve all working functionality and prior requirements; desktop/Linux OS remains a separate build track.

## Business systems
ERP (finance, procurement, inventory, operations, reporting); HRMS (employees, payroll, attendance, recruitment, leave, performance); CRM (customers, pipelines, leads, quotes, follow-ups, support); SCM (suppliers, sourcing, stock, warehouse, shipping, fulfilment); FSM (technicians, scheduling, jobs, maintenance); fleet (vehicles, drivers, fuel, maintenance, tracking, routes).

## Universal portal engine
Reuse existing tenant/auth infrastructure. One configurable engine: drag-and-drop builder, white label, custom domains, tenant isolation, RBAC, authentication/registration, AI assistants, workflows, dashboards, payments/subscriptions, APIs/MCP, PWA, audit logs, POPIA safeguards, industry templates.
- Customer: orders, invoices, quotes, payments, subscriptions, bookings, support.
- Student: LMS, courses, exams, assignments, attendance, results, certificates.
- Public: enquiries, applications, registration, complaints, information, AI receptionists.
- Vendor: purchase orders, invoices, procurement, stock, payments.
- Candidate: applications, CVs, interviews, assessments, offers.
- Patient: appointments, authorised records, prescriptions, billing; specialist compliance gate.

## Architecture and priorities
Jarvis routing; Hermes governed execution; Paperclip coordination; Supabase auth/database; Vercel hosting; Ollama local inference; GPT/Codex and Claude Code development; APIs/MCP; Remote Desktop Commander. Preserve CRM, LMS, marketing, commerce, finance, receptionist, security, voice and autonomous agents. Require tenant-scoped queues, least privilege, approvals, audit, budgets, retries and secure transport.
P0: shared infrastructure, customer/student/public portals. P1: vendor/candidate, ERP/HRMS, builder. P2: patient, advanced fleet/FSM. CRM and SCM retained in scope.

## Sequence and release
Audit routes, tables, migrations and tests; map gaps; extend shared auth/tenancy; build reusable engine; connect modules and governed agents; configure builder; run functional, regression, integration, security and tenant-isolation tests; prepare pre-production. Target 99% weighted acceptance and 100% critical release/security tests. Define weights before scoring. No production deployment without explicit founder approval. Never report plans as implemented. Never commit credentials.

## Development board
- Verified: canonical remote; old main fast-forwarded to b04bf7e; untracked preview preserved.
- Verified: engine health integration commit 5e932fd; three bridge tests passed on 7 December. Actual execution and orchestration not verified.
- In progress: reconstructed master scope, repository documentation.
- Outstanding: full feature inventory, authenticated cross-machine transport, execution contract, portal engine, business module gaps, acceptance matrix.
- Blocked: production release until critical tests and founder approval.
- Next: baseline tests, tenant boundary audit, P0 design.

Innovate. Automate. Elevate.
