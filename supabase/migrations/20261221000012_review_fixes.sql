-- LABFIS · Fixes from the code review of 2026-12-21.

-- Time rules, for every client: nothing is booked or approved once its block ended,
-- and a reservation that already took place keeps its status, place and time.
create or replace function public.reject_past_slot() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_moved boolean := tg_op = 'INSERT';
begin
  if tg_op = 'UPDATE' then
    v_moved := (new.date, new.slot_id) is distinct from (old.date, old.slot_id);
    if old.status = 'approved' and (new.status, new.lab_id, new.date, new.slot_id) is distinct from (old.status, old.lab_id, old.date, old.slot_id)
       and (old.date + (select t.end_time from public.time_slots t where t.id = old.slot_id)) at time zone 'America/Guayaquil' <= now() then
      perform public.fail('ALREADY_HELD');
    end if;
    v_moved := v_moved or (new.status = 'approved' and old.status <> 'approved');
  end if;
  if v_moved and (new.date + (select t.end_time from public.time_slots t where t.id = new.slot_id)) at time zone 'America/Guayaquil' <= now() then
    perform public.fail('PAST_DATE');
  end if;
  return new;
end;
$$;
drop trigger reservation_requests_not_past on public.reservation_requests;
create trigger reservation_requests_not_past before insert or update on public.reservation_requests
  for each row execute function public.reject_past_slot();

-- A teacher keeps seeing the laboratory of their own reservations after it is hidden.
create function public.list_my_labs() returns table (id uuid, code text, name text, capacity integer)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.code, l.name, l.capacity from public.labs l
   where public.current_user_role() is not null
     and exists (select 1 from public.reservation_requests r where r.lab_id = l.id and r.requester_id = auth.uid());
$$;
revoke all on function public.list_my_labs() from public, anon, authenticated;
grant execute on function public.list_my_labs() to authenticated;

-- Old requests that nobody reviewed no longer use up the limit of pending requests.
create or replace function public.create_reservation_request(
  p_lab_id uuid, p_date date, p_slot_id smallint,
  p_type public.reservation_type, p_attendees integer, p_reason text)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_lab public.labs;
  v_row public.reservation_requests;
  v_sequence text;
begin
  if auth.uid() is null then perform public.fail('NOT_AUTHENTICATED'); end if;
  if public.current_user_role() is distinct from 'professor' then perform public.fail('FORBIDDEN'); end if;
  if p_lab_id is null or p_date is null or p_slot_id is null or p_type is null
     or p_attendees is null or p_reason is null or length(btrim(p_reason)) = 0 then
    perform public.fail('MISSING_FIELDS');
  end if;
  if length(p_reason) > 500 then perform public.fail('TEXT_TOO_LONG'); end if;

  select * into v_lab from public.labs where id = p_lab_id and is_visible;
  if not found then perform public.fail('LAB_NOT_FOUND'); end if;
  if not exists (select 1 from public.time_slots where id = p_slot_id) then perform public.fail('INVALID_SLOT'); end if;
  if p_date < public.today_local() then perform public.fail('PAST_DATE'); end if;
  if p_attendees < 1 then perform public.fail('INVALID_ATTENDEES'); end if;
  if p_attendees > v_lab.capacity then perform public.fail('CAPACITY_EXCEEDED'); end if;
  if p_type in ('class_recovery', 'exam') and public.is_cultural_block(p_date, p_slot_id) then
    perform public.fail('CULTURAL_BLOCK');
  end if;
  if public.slot_status(p_lab_id, p_date, p_slot_id) in ('class', 'unavailable', 'reserved') then
    perform public.fail('SLOT_UNAVAILABLE');
  end if;
  if (select count(*) from public.reservation_requests where requester_id = auth.uid() and status = 'pending'
        and date >= public.today_local()) >= 20 then
    perform public.fail('TOO_MANY_PENDING');
  end if;

  v_sequence := nextval('public.reservation_request_seq')::text;
  insert into public.reservation_requests (code, requester_id, lab_id, date, slot_id, reservation_type, attendees, reason)
  values ('SOL-' || to_char(p_date, 'YYYY') || '-' || lpad(v_sequence, greatest(4, length(v_sequence)), '0'),
          auth.uid(), p_lab_id, p_date, p_slot_id, p_type, p_attendees, btrim(p_reason))
  returning * into v_row;

  perform public.log_status_change(v_row, null, null, auth.uid(),
    'Tu solicitud ' || v_row.code || ' fue registrada y está pendiente de revisión.');
  perform public.notify_staff(v_row.id, 'new_request', 'Nueva solicitud ' || v_row.code || ' para ' || v_lab.name || '.');
  return v_row;
end;
$$;
