-- Keep capability material out of request storage. The existing quote RPC
-- still owns CRM/quote creation, in the same transaction as the replay record.
create table public.service_enquiry_requests (
  org_id uuid not null references public.organizations(id) on delete cascade,
  request_hash bytea not null,
  payload_hash bytea not null,
  quote_id uuid not null references public.service_quotes(id) on delete cascade,
  primary key (org_id, request_hash)
);
alter table public.service_enquiry_requests enable row level security;
revoke all on public.service_enquiry_requests from public, anon, authenticated;

create function public.create_service_enquiry_once(
  p_org uuid, p_request_id uuid, p_lead_id text, p_quote_id uuid, p_token text,
  p_package text, p_name text, p_email text, p_phone text, p_company text, p_message text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := p_org;
  v_request bytea;
  v_payload bytea;
  v_saved bytea;
  v_token text;
  v_result jsonb;
begin
  if v_org is null then
    select id into v_org from public.organizations where slug = 'ai-autotech' limit 1;
  end if;
  if v_org is null or p_request_id is null then
    return jsonb_build_object('ok', false, 'error', 'Request unavailable.');
  end if;

  v_request := sha256(convert_to(p_request_id::text, 'UTF8'));
  v_payload := sha256(convert_to(jsonb_build_array(
    p_package, btrim(p_name), lower(btrim(p_email)), btrim(p_phone),
    btrim(p_company), left(btrim(p_message), 3000)
  )::text, 'UTF8'));

  perform pg_advisory_xact_lock(hashtextextended(v_org::text || ':' || encode(v_request, 'hex'), 0));
  select r.payload_hash, q.accept_token into v_saved, v_token
    from public.service_enquiry_requests r
    join public.service_quotes q on q.id = r.quote_id and q.org_id = r.org_id
    where r.org_id = v_org and r.request_hash = v_request;

  if found then
    if v_payload is distinct from v_saved then
      return jsonb_build_object('ok', false, 'code', 'request_conflict');
    end if;
    return jsonb_build_object('ok', true, 'token', v_token, 'replayed', true);
  end if;

  v_result := public.create_service_enquiry(v_org, p_lead_id, p_quote_id, p_token,
    p_package, p_name, p_email, p_phone, p_company, p_message);
  if (v_result ->> 'ok')::boolean is true then
    insert into public.service_enquiry_requests(org_id, request_hash, payload_hash, quote_id)
    values (v_org, v_request, v_payload, p_quote_id);
  end if;
  return v_result;
end;
$$;
revoke all on function public.create_service_enquiry_once(uuid, uuid, text, uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_service_enquiry_once(uuid, uuid, text, uuid, text, text, text, text, text, text, text) to service_role;
