import { createHash } from "node:crypto";

const V4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const UUID = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const TOKEN = /^[a-f0-9]{64}$/;

export function serviceEnquiryIds(requestId, orgId) {
  if (typeof requestId !== "string" || !V4.test(requestId) ||
      typeof orgId !== "string" || !UUID.test(orgId)) return null;
  const hash = (label) => createHash("sha256")
    .update(`aiautotech:service-enquiry:v1:${label}:${orgId.toLowerCase()}:${requestId.toLowerCase()}`)
    .digest("hex");
  const hex = hash("quote");
  const quoteId = `${hex.slice(0,8)}-${hex.slice(8,12)}-8${hex.slice(13,16)}-8${hex.slice(17,20)}-${hex.slice(20,32)}`;
  return { leadId: `service-enquiry-${hash("lead")}`, quoteId };
}

/** Never return an existing acceptance capability for a different canonical request. */
export function matchingQuoteToken(row, request) {
  if (!row || !request || typeof row.accept_token !== "string" || !TOKEN.test(row.accept_token)) return null;
  for (const field of ["org_id", "id", "lead_id", "package_code", "contact_name", "email", "phone", "company", "message"]) {
    if (typeof request[field] !== "string" || row[field] !== request[field]) return null;
  }
  return row.accept_token;
}
