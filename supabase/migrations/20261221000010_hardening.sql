-- LABFIS · Rules that must hold no matter which client writes.

-- Reservations: a time block that already ended today cannot be requested or assigned.
create function public.reject_past_slot() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.date + (select t.end_time from public.time_slots t where t.id = new.slot_id)) at time zone 'America/Guayaquil' <= now() then
    perform public.fail('PAST_DATE');
  end if;
  return new;
end;
$$;
create trigger reservation_requests_not_past before insert on public.reservation_requests
  for each row execute function public.reject_past_slot();

-- Timetable: no weekly class can be placed on a cultural block.
create function public.reject_cultural_class() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.cultural_blocks c where c.weekday = new.weekday and c.slot_id = new.slot_id) then
    perform public.fail('CULTURAL_BLOCK');
  end if;
  return new;
end;
$$;
create trigger class_schedules_not_cultural before insert or update on public.class_schedules
  for each row execute function public.reject_cultural_class();

-- Storage: at most 6 objects per request, so a pending request cannot be used to fill the bucket.
create or replace function public.can_access_document(p_name text, p_write boolean) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.reservation_requests r
     where r.id::text = split_part(p_name, '/', 2)
       and split_part(p_name, '/', 1) = r.requester_id::text
       and public.current_user_role() is not null
       and case when p_write then r.requester_id = auth.uid() and r.status = 'pending'
                  and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'
                  and (select count(*) from storage.objects o where o.bucket_id = 'request-documents'
                        and o.name like r.requester_id::text || '/' || r.id::text || '/%') < 6
                else r.requester_id = auth.uid() or public.is_staff() end);
$$;

revoke all on function public.reject_past_slot(), public.reject_cultural_class() from public, anon, authenticated;
