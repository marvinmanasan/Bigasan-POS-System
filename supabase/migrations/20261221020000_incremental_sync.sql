-- Counts identify the already saved portion of append-only arrays.
create function public.demo_checkpoint(incoming_device uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('revision',revision,'sales',jsonb_array_length(state->'sales'),
 'payments',jsonb_array_length(state->'payments'),'movements',jsonb_array_length(state->'movements'),
 'customers',jsonb_array_length(state->'customers'))
 from public.demo_snapshots where owner_id=auth.uid() and device_id=incoming_device;
$$;

create function public.save_demo_changes(incoming_device uuid, incoming_revision bigint, base_revision bigint, changes jsonb)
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
 state=jsonb_build_object(
  'rice', changes->'rice',
  'sales',receipts,
  'payments',(changes->'payments') || (old_state->'payments'),
  'movements',(changes->'movements') || (old_state->'movements'),
  'customers',(old_state->'customers') || (changes->'customers'))
 where owner_id=auth.uid() and device_id=incoming_device;
 return incoming_revision;
end;
$$;
revoke all on function public.demo_checkpoint(uuid),public.save_demo_changes(uuid,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.demo_checkpoint(uuid),public.save_demo_changes(uuid,bigint,bigint,jsonb) to authenticated;
