-- One isolated fictional demo per signed-in browser identity.
create table public.demo_snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  device_id uuid not null,
  revision bigint not null check (revision between 1 and 9007199254740991),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  saved_at timestamptz not null default now()
);

alter table public.demo_snapshots enable row level security;
revoke all on public.demo_snapshots from public, anon, authenticated;
grant select, insert, update on public.demo_snapshots to authenticated;

create policy "Demo owner can read"
on public.demo_snapshots for select to authenticated
using ((select auth.uid()) = owner_id);

create policy "Demo owner can create"
on public.demo_snapshots for insert to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Demo owner can update"
on public.demo_snapshots for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create function public.save_demo_snapshot(
  incoming_device uuid,
  incoming_revision bigint,
  incoming_state jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  stored_device uuid;
  stored_revision bigint;
begin
  if caller is null then
    raise exception 'Sign in before saving demo data';
  end if;

  insert into public.demo_snapshots as existing (owner_id, device_id, revision, state)
  values (caller, incoming_device, incoming_revision, incoming_state)
  on conflict (owner_id) do update
    set revision = excluded.revision, state = excluded.state, saved_at = now()
    where existing.device_id = excluded.device_id
      and existing.revision < excluded.revision;

  select device_id, revision into strict stored_device, stored_revision
  from public.demo_snapshots
  where owner_id = caller;

  if stored_device <> incoming_device then
    raise exception 'This demo is already associated with another checkout device';
  end if;

  return stored_revision;
end;
$$;

revoke all on function public.save_demo_snapshot(uuid, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.save_demo_snapshot(uuid, bigint, jsonb) to authenticated;
