# Internal engine integration — pre-production
This branch adds an owner-only health endpoint and an authenticated loopback bridge. It does not grant agents execution permission, dispatch jobs, expose local ports, or apply database migrations. Existing approval, tenancy and CRM code remain unchanged.

On each machine run node scripts/local-engines.mjs --probe to inspect local engine health. Set AIOS_BRIDGE_TOKEN to a unique cryptographically random secret (at least 32 characters), then run node scripts/local-engines.mjs. On macOS set AIOS_HERMES_BIN to the installed Hermes executable if it is not on PATH. Do not commit secrets. The bridge listens only on loopback port 8789.

Run the command-centre backend on the Dell and set AIOS_DELL_BRIDGE_TOKEN in its server-only environment. The Mac requires an approved private SSH tunnel mapping Dell loopback 8790 to Mac loopback 8789, plus AIOS_MAC_BRIDGE_TOKEN. Do not enable inbound SSH or expose engine ports automatically. Configure genuine Supabase auth; fixture mode is denied. An authenticated AI AutoTech agency owner can then GET /api/internal/engines. A cloud-hosted instance cannot reach these loopback services without a separate secure outbound worker design.

Next gates: authenticated cross-machine transport, Hermes execution contract, Paperclip company/agent mapping, durable job queue, explicit approval and audit, local-only Jarvis model routing, end-to-end verification. Linux desktop distribution remains a separate build track. No production release is authorized.
