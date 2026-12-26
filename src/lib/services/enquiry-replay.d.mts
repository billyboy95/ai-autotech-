export type PersistedServiceEnquiry = {
  org_id: string; id: string; lead_id: string; package_code: string;
  contact_name: string; email: string; phone: string; company: string; message: string;
};
export function serviceEnquiryIds(requestId: string, orgId: string | null): { leadId: string; quoteId: string } | null;
export function matchingQuoteToken(row: unknown, request: PersistedServiceEnquiry): string | null;
