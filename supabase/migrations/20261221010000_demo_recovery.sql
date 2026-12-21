-- A signed-in browser can issue a recovery code for its own latest ledger.
-- Only digests live here. No recovery secrets are included in the public snapshot.
create schema if not exists pos_private;
revoke all on schema pos_private from public, anon, authenticated;
create table pos_private.recovery (
 owner_id uuid primary key references public.demo_snapshots(owner_id) on delete cascade,
 digest bytea unique not null
);
alter table pos_private.recovery enable row level security;
revoke all on pos_private.recovery from public, anon, authenticated;

create function public.issue_demo_code()
returns text language plpgsql security definer set search_path = '' as $$
declare
 token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
 if auth.uid() is null or not exists(select 1 from public.demo_snapshots where owner_id=auth.uid()) then
   raise exception 'Save online first';
 end if;
 insert into pos_private.recovery(owner_id,digest)
 values(auth.uid(),sha256(convert_to(token,'UTF8')))
 on conflict(owner_id) do update set digest=excluded.digest;
 return token;
end;
$$;
revoke all on function public.issue_demo_code() from public, anon, authenticated;
grant execute on function public.issue_demo_code() to authenticated;

create function public.read_demo_backup(recovery_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('state',s.state,'savedAt',s.saved_at,'revision',s.revision,
   'sameDevice',case when s.owner_id=auth.uid() then s.device_id else null end)
 from pos_private.recovery k join public.demo_snapshots s using(owner_id)
 where auth.uid() is not null and length(recovery_code)=64
 and k.digest=sha256(convert_to(recovery_code,'UTF8'));
$$;
revoke all on function public.read_demo_backup(text) from public, anon, authenticated;
grant execute on function public.read_demo_backup(text) to authenticated;
