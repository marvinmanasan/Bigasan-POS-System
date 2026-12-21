-- Keep expenses, day closings, customer details and the store profile on incremental saves.
-- Older clients send no extras, so existing keys are kept as they are.
create or replace function public.save_demo_changes(incoming_device uuid, incoming_revision bigint, base_revision bigint, changes jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
 old_state jsonb;
 old_revision bigint;
 receipts jsonb;
begin
 select state,revision into old_state,old_revision from public.demo_snapshots
 where owner_id=auth.uid() and device_id=incoming_device for update;
 if not found then return 0; end if;
 if old_revision >= incoming_revision then return old_revision; end if;
 if old_revision <> base_revision then return 0; end if;
 receipts := changes->'sales' || (old_state->'sales');
 if changes->'reversals' <> '{}'::jsonb then
   select jsonb_agg(coalesce(changes->'reversals'->(item->>'id'),item) order by n)
   into receipts from jsonb_array_elements(receipts) with ordinality as t(item,n);
 end if;
 update public.demo_snapshots set revision=incoming_revision, saved_at=now(),
 state=old_state || coalesce(changes->'extras','{}'::jsonb) || jsonb_build_object(
  'rice', changes->'rice',
  'sales',receipts,
  'payments',(changes->'payments') || (old_state->'payments'),
  'movements',(changes->'movements') || (old_state->'movements'),
  'customers',(old_state->'customers') || (changes->'customers'))
 where owner_id=auth.uid() and device_id=incoming_device;
 return incoming_revision;
end;
$$;
revoke all on function public.save_demo_changes(uuid,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_demo_changes(uuid,bigint,bigint,jsonb) to authenticated;
