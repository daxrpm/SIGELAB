-- LABFIS · Business operations for gestor/admin, documents, reminders and public read model.

-- ------------------------------------------------------------ notifications
create function public.notify(p_user uuid, p_request uuid, p_kind text, p_message text) returns void
language sql security definer set search_path = ''
as $$ insert into public.notifications (user_id, request_id, kind, message) values (p_user, p_request, p_kind, p_message); $$;

create function public.notify_staff(p_request uuid, p_kind text, p_message text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, request_id, kind, message)
  select p.id, p_request, p_kind, p_message from public.profiles p
   where p.is_active and p.role in ('admin', 'lab_manager') and p.id is distinct from auth.uid();
$$;

create function public.log_history(p_request public.reservation_requests, p_from public.request_status, p_reason text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.request_status_history (request_id, from_status, to_status, reason, changed_by)
  values (p_request.id, p_from, p_request.status, p_reason, auth.uid());
$$;

-- ---------------------------------------------------------------- read model
-- Set-based (one pass) instead of one slot_status() call per cell. Anonymous callers get no reservation code.
create or replace function public.get_availability(p_date date)
returns table (lab_id uuid, slot_id smallint, status text, reserved_code text)
language sql stable security definer set search_path = ''
as $$
  select l.id, t.id,
         case when c.lab_id is not null then 'class'
              when u.lab_id is not null then 'unavailable'
              when a.lab_id is not null then 'reserved'
              when exists (select 1 from public.reservation_requests p
                            where p.lab_id = l.id and p.date = p_date and p.slot_id = t.id and p.status = 'pending') then 'requested'
              else 'free' end,
         case when c.lab_id is null and u.lab_id is null and public.current_user_role() is not null then a.code end
    from public.labs l
    cross join public.time_slots t
    left join public.class_schedules c on c.lab_id = l.id and c.slot_id = t.id and c.weekday = extract(isodow from p_date)::smallint
    left join public.lab_unavailability u on u.lab_id = l.id and u.slot_id = t.id and u.date = p_date
    left join public.reservation_requests a on a.lab_id = l.id and a.slot_id = t.id and a.date = p_date and a.status = 'approved'
   where l.is_visible or public.is_staff()
   order by l.code, t.id;
$$;

-- Weekly timetable. Exposes the subject only: no teacher or requester data.
create function public.get_lab_schedule(p_lab_id uuid)
returns table (weekday smallint, slot_id smallint, subject_id uuid, subject_code text, subject_name text, career_code text, group_label text)
language sql stable security definer set search_path = ''
as $$
  select c.weekday, c.slot_id, c.subject_id, s.code, coalesce(s.name, c.subject, 'Clase'), k.code, c.group_label
    from public.class_schedules c
    join public.labs l on l.id = c.lab_id and (l.is_visible or public.is_staff())
    left join public.subjects s on s.id = c.subject_id
    left join public.careers k on k.id = s.career_id
   where c.lab_id = p_lab_id order by c.weekday, c.slot_id;
$$;

create or replace function public.list_reservations_admin()
returns table (
  id uuid, code text, requester_id uuid, requester_name text, lab_id uuid, lab_name text, lab_code text,
  date date, slot_id smallint, reservation_type public.reservation_type, attendees integer, reason text,
  status public.request_status, created_at timestamptz, has_conflict boolean, is_blocked boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  return query
  select r.id, r.code, r.requester_id, p.full_name, r.lab_id, l.name, l.code,
         r.date, r.slot_id, r.reservation_type, r.attendees, r.reason, r.status, r.created_at,
         (r.status in ('pending', 'approved') and exists (
            select 1 from public.reservation_requests o
            where o.id <> r.id and o.lab_id = r.lab_id and o.date = r.date and o.slot_id = r.slot_id
              and o.status in ('pending', 'approved'))),
         (r.status = 'pending' and public.slot_status(r.lab_id, r.date, r.slot_id) in ('class', 'unavailable', 'reserved'))
  from public.reservation_requests r
  join public.profiles p on p.id = r.requester_id
  join public.labs l on l.id = r.lab_id
  order by r.date, r.slot_id, r.created_at;
end;
$$;

-- Paged and filtered in the database. p_scope: all | soon (today/tomorrow) | upcoming (from today).
create function public.search_reservations(
  p_id uuid default null, p_lab uuid default null, p_status public.request_status default null,
  p_conflicts boolean default false, p_q text default null, p_scope text default 'all',
  p_newest_first boolean default false, p_page integer default 1, p_size integer default 24)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := public.today_local();
  v_size integer := least(greatest(coalesce(p_size, 24), 1), 100);
  v_offset integer := (greatest(coalesce(p_page, 1), 1) - 1) * v_size;
  v_q text := nullif(lower(btrim(coalesce(p_q, ''))), '');
  v_result jsonb;
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  with base as (
    select r.*, p.full_name as requester_name, p.email as requester_email, l.name as lab_name, l.code as lab_code,
           r.status in ('pending', 'approved') and count(*) filter (where r.status in ('pending', 'approved'))
             over (partition by r.lab_id, r.date, r.slot_id) > 1 as has_conflict
      from public.reservation_requests r
      join public.profiles p on p.id = r.requester_id
      join public.labs l on l.id = r.lab_id
  ), scoped as (
    select * from base b
     where (p_id is null or b.id = p_id)
       and (p_lab is null or b.lab_id = p_lab)
       and (v_q is null or position(v_q in lower(concat_ws(' ', b.code, b.requester_name, b.reason, b.lab_name, b.lab_code))) > 0)
       and (p_scope = 'all' or (p_scope = 'soon' and b.date between v_today and v_today + 1) or (p_scope = 'upcoming' and b.date >= v_today))
  ), filtered as (
    select * from scoped s where (p_status is null or s.status = p_status) and (not coalesce(p_conflicts, false) or s.has_conflict)
  ), paged as (
    select f.* from filtered f
     order by case when p_newest_first then f.date end desc, case when not p_newest_first then f.date end,
              f.slot_id, f.created_at, f.id
     limit v_size offset v_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'counts', (select jsonb_build_object('all', count(*), 'pending', count(*) filter (where status = 'pending'),
        'approved', count(*) filter (where status = 'approved'), 'rejected', count(*) filter (where status = 'rejected'),
        'cancelled', count(*) filter (where status = 'cancelled'), 'conflicts', count(*) filter (where has_conflict),
        'pending_conflicts', count(*) filter (where has_conflict and status = 'pending'),
        'pending_soon', count(*) filter (where status = 'pending' and date between v_today and v_today + 1)) from scoped),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'id', g.id, 'code', g.code, 'requester_id', g.requester_id, 'requester_name', g.requester_name, 'requester_email', g.requester_email,
        'lab_id', g.lab_id, 'lab_name', g.lab_name, 'lab_code', g.lab_code, 'date', g.date, 'slot_id', g.slot_id,
        'reservation_type', g.reservation_type, 'attendees', g.attendees, 'reason', g.reason, 'status', g.status,
        'rejection_reason', g.rejection_reason, 'created_at', g.created_at, 'has_conflict', g.has_conflict,
        'is_blocked', g.status = 'pending' and public.slot_status(g.lab_id, g.date, g.slot_id) in ('class', 'unavailable', 'reserved'),
        'is_cultural', public.is_cultural_block(g.date, g.slot_id),
        'justification_note', g.justification_note,
        'documents', (select count(*) from public.request_documents d where d.request_id = g.id))
      order by case when p_newest_first then g.date end desc, case when not p_newest_first then g.date end,
               g.slot_id, g.created_at, g.id) from paged g), '[]'::jsonb))
    into v_result;
  return v_result;
end;
$$;

create function public.list_professors() returns table (id uuid, full_name text, email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  return query select p.id, p.full_name, p.email from public.profiles p
                where p.is_active and p.role = 'professor' order by p.full_name;
end;
$$;

-- --------------------------------------------------------- request lifecycle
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
  if (select count(*) from public.reservation_requests where requester_id = auth.uid() and status = 'pending') >= 20 then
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

create or replace function public.approve_reservation_request(p_request_id uuid)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
  if v_row.status <> 'pending' then perform public.fail('NOT_PENDING'); end if;
  if v_row.date < public.today_local() then perform public.fail('PAST_DATE'); end if;

  perform pg_advisory_xact_lock(hashtextextended(v_row.lab_id::text || v_row.date::text || v_row.slot_id::text, 0));
  if public.slot_status(v_row.lab_id, v_row.date, v_row.slot_id) in ('class', 'unavailable', 'reserved') then
    perform public.fail('CONFLICT');
  end if;
  if public.is_cultural_block(v_row.date, v_row.slot_id) then
    if v_row.reservation_type in ('class_recovery', 'exam') then perform public.fail('CULTURAL_BLOCK'); end if;
    if not exists (select 1 from public.request_documents d where d.request_id = v_row.id) then
      perform public.fail('DOCUMENT_REQUIRED');
    end if;
  end if;

  begin
    update public.reservation_requests
       set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), rejection_reason = null
     where id = p_request_id returning * into v_row;
  exception when unique_violation then perform public.fail('CONFLICT');
  end;
  perform public.log_history(v_row, 'pending', null);
  perform public.notify(v_row.requester_id, v_row.id, 'approved', 'Tu solicitud ' || v_row.code || ' fue aprobada.');
  return v_row;
end;
$$;

create or replace function public.reject_reservation_request(p_request_id uuid, p_reason text)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then perform public.fail('REASON_REQUIRED'); end if;
  if length(p_reason) > 500 then perform public.fail('TEXT_TOO_LONG'); end if;
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
  if v_row.status <> 'pending' then perform public.fail('NOT_PENDING'); end if;

  update public.reservation_requests
     set status = 'rejected', rejection_reason = btrim(p_reason), reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request_id returning * into v_row;
  perform public.log_history(v_row, 'pending', btrim(p_reason));
  perform public.notify(v_row.requester_id, v_row.id, 'rejected', 'Tu solicitud ' || v_row.code || ' fue rechazada.');
  return v_row;
end;
$$;

create function public.request_justification(p_request_id uuid, p_note text)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  if p_note is null or length(btrim(p_note)) = 0 then perform public.fail('REASON_REQUIRED'); end if;
  if length(p_note) > 500 then perform public.fail('TEXT_TOO_LONG'); end if;
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
  if v_row.status <> 'pending' then perform public.fail('NOT_PENDING'); end if;
  update public.reservation_requests set justification_note = btrim(p_note), justification_requested_at = now()
   where id = p_request_id returning * into v_row;
  perform public.log_history(v_row, 'pending', 'Justificación solicitada: ' || btrim(p_note));
  perform public.notify(v_row.requester_id, v_row.id, 'justification',
    'Tu solicitud ' || v_row.code || ' necesita un documento de respaldo.');
  return v_row;
end;
$$;

create or replace function public.cancel_reservation_request(p_request_id uuid)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
  v_prev public.request_status;
begin
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found or v_row.requester_id is distinct from auth.uid() or public.current_user_role() is null then
    perform public.fail('FORBIDDEN');
  end if;
  if v_row.status not in ('pending', 'approved') then perform public.fail('NOT_CANCELLABLE'); end if;
  v_prev := v_row.status;
  update public.reservation_requests set status = 'cancelled' where id = p_request_id returning * into v_row;
  perform public.log_history(v_row, v_prev, null);
  perform public.notify_staff(v_row.id, 'cancelled', 'La solicitud ' || v_row.code || ' fue cancelada por el docente.');
  return v_row;
end;
$$;

create function public.staff_cancel_reservation(p_request_id uuid, p_reason text)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
  v_prev public.request_status;
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  if p_reason is null or length(btrim(p_reason)) = 0 then perform public.fail('REASON_REQUIRED'); end if;
  if length(p_reason) > 500 then perform public.fail('TEXT_TOO_LONG'); end if;
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
  if v_row.status not in ('pending', 'approved') then perform public.fail('NOT_CANCELLABLE'); end if;
  v_prev := v_row.status;
  update public.reservation_requests set status = 'cancelled', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request_id returning * into v_row;
  perform public.log_history(v_row, v_prev, btrim(p_reason));
  if v_row.requester_id is distinct from auth.uid() then
    perform public.notify(v_row.requester_id, v_row.id, 'cancelled', 'Tu reserva ' || v_row.code || ' fue cancelada por administración.');
  end if;
  return v_row;
end;
$$;

-- p_id null: direct, already approved reservation (hidden labs allowed, e.g. exams in a restricted lab).
-- p_id set: edit a pending/approved one.
create function public.staff_save_reservation(
  p_id uuid, p_requester uuid, p_lab_id uuid, p_date date, p_slot_id smallint,
  p_type public.reservation_type, p_attendees integer, p_reason text)
returns public.reservation_requests
language plpgsql security definer set search_path = ''
as $$
declare
  v_lab public.labs;
  v_row public.reservation_requests;
  v_seq text;
  v_requester uuid := coalesce(p_requester, auth.uid());
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  if p_lab_id is null or p_date is null or p_slot_id is null or p_type is null or p_attendees is null
     or length(btrim(coalesce(p_reason, ''))) = 0 then perform public.fail('MISSING_FIELDS'); end if;
  if length(p_reason) > 500 then perform public.fail('TEXT_TOO_LONG'); end if;
  select * into v_lab from public.labs where id = p_lab_id;
  if not found then perform public.fail('LAB_NOT_FOUND'); end if;
  if not exists (select 1 from public.time_slots where id = p_slot_id) then perform public.fail('INVALID_SLOT'); end if;
  if p_date < public.today_local() then perform public.fail('PAST_DATE'); end if;
  if p_attendees < 1 then perform public.fail('INVALID_ATTENDEES'); end if;
  if p_attendees > v_lab.capacity then perform public.fail('CAPACITY_EXCEEDED'); end if;
  if p_type in ('class_recovery', 'exam') and public.is_cultural_block(p_date, p_slot_id) then perform public.fail('CULTURAL_BLOCK'); end if;

  if p_id is not null then
    select * into v_row from public.reservation_requests where id = p_id for update;
    if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
    if v_row.status not in ('pending', 'approved') then perform public.fail('NOT_EDITABLE'); end if;
  elsif not exists (select 1 from public.profiles where id = v_requester and is_active and role <> 'student') then
    perform public.fail('REQUESTER_NOT_FOUND');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_lab_id::text || p_date::text || p_slot_id::text, 0));
  if (p_id is null or (v_row.lab_id, v_row.date, v_row.slot_id) is distinct from (p_lab_id, p_date, p_slot_id))
     and public.slot_status(p_lab_id, p_date, p_slot_id) in ('class', 'unavailable', 'reserved') then
    perform public.fail('SLOT_UNAVAILABLE');
  end if;

  begin
    if p_id is null then
      v_seq := nextval('public.reservation_request_seq')::text;
      insert into public.reservation_requests (code, requester_id, lab_id, date, slot_id, reservation_type, attendees, reason, status, reviewed_by, reviewed_at)
      values ('SOL-' || to_char(p_date, 'YYYY') || '-' || lpad(v_seq, greatest(4, length(v_seq)), '0'),
              v_requester, p_lab_id, p_date, p_slot_id, p_type, p_attendees, btrim(p_reason), 'approved', auth.uid(), now())
      returning * into v_row;
      perform public.log_history(v_row, null, 'Reserva asignada por administración.');
    else
      update public.reservation_requests set lab_id = p_lab_id, date = p_date, slot_id = p_slot_id,
             reservation_type = p_type, attendees = p_attendees, reason = btrim(p_reason)
       where id = p_id returning * into v_row;
      delete from public.notifications where request_id = v_row.id and kind = 'reminder';
      perform public.log_history(v_row, v_row.status, 'Datos modificados por administración.');
    end if;
  exception when unique_violation then perform public.fail('CONFLICT');
  end;
  if v_row.requester_id is distinct from auth.uid() then
    perform public.notify(v_row.requester_id, v_row.id, case when p_id is null then 'approved' else 'changed' end,
      case when p_id is null then 'Se te asignó la reserva ' || v_row.code || ' en ' || v_lab.name || '.'
           else 'Administración modificó tu reserva ' || v_row.code || '. Revisa los datos.' end);
  end if;
  return v_row;
end;
$$;

create function public.admin_delete_reservation(p_request_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then perform public.fail('FORBIDDEN'); end if;
  delete from public.reservation_requests where id = p_request_id;
  if not found then perform public.fail('REQUEST_NOT_FOUND'); end if;
end;
$$;

-- ---------------------------------------------------------------- documents
create function public.attach_request_document(p_request_id uuid, p_path text, p_file_name text, p_size integer)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.reservation_requests;
  v_id uuid;
begin
  select * into v_row from public.reservation_requests where id = p_request_id for update;
  if not found or v_row.requester_id is distinct from auth.uid() or public.current_user_role() is null then perform public.fail('FORBIDDEN'); end if;
  if v_row.status <> 'pending' then perform public.fail('NOT_PENDING'); end if;
  if p_path is null or p_path not like auth.uid()::text || '/' || p_request_id::text || '/%'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'request-documents' and o.name = p_path) then
    perform public.fail('DOCUMENT_INVALID');
  end if;
  if (select count(*) from public.request_documents where request_id = p_request_id) >= 3 then perform public.fail('TOO_MANY_DOCUMENTS'); end if;
  insert into public.request_documents (request_id, path, file_name, size_bytes, uploaded_by)
  values (p_request_id, p_path, left(btrim(p_file_name), 160), p_size, auth.uid()) returning id into v_id;
  perform public.log_history(v_row, v_row.status, 'Documento de respaldo adjuntado.');
  perform public.notify_staff(v_row.id, 'document', 'La solicitud ' || v_row.code || ' tiene un nuevo documento de respaldo.');
  return v_id;
end;
$$;
create policy request_documents_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'request-documents' and (select public.is_admin()));

-- ---------------------------------------------------------------- reminders
-- Idempotent: one reminder per approved reservation that starts within 24 h.
create function public.ensure_reminders() returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if public.current_user_role() is null then return 0; end if;
  insert into public.notifications (user_id, request_id, kind, message)
  select r.requester_id, r.id, 'reminder',
         'Recordatorio: tienes reservado ' || l.name || ' el ' || to_char(r.date, 'DD/MM') || ' a las ' || to_char(t.start_time, 'HH24:MI') || '.'
    from public.reservation_requests r
    join public.labs l on l.id = r.lab_id join public.time_slots t on t.id = r.slot_id
   where r.requester_id = auth.uid() and r.status = 'approved'
     and (r.date + t.start_time) at time zone 'America/Guayaquil' between now() and now() + interval '24 hours'
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- -------------------------------------------------------------------- users
create function public.accept_privacy() returns void
language sql security definer set search_path = ''
as $$ update public.profiles set privacy_accepted_at = coalesce(privacy_accepted_at, now()) where id = auth.uid(); $$;

create function public.admin_update_user(p_user uuid, p_full_name text, p_role public.user_role, p_active boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then perform public.fail('FORBIDDEN'); end if;
  if length(btrim(coalesce(p_full_name, ''))) not between 2 and 120 or p_role is null or p_active is null then perform public.fail('MISSING_FIELDS'); end if;
  -- Self-protection also guarantees that at least one active administrator always remains.
  if p_user = auth.uid() and (p_role <> 'admin' or not p_active) then perform public.fail('SELF_CHANGE'); end if;
  update public.profiles set full_name = btrim(p_full_name), role = p_role, is_active = p_active where id = p_user;
  if not found then perform public.fail('USER_NOT_FOUND'); end if;
  update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', p_role::text)
   where id = p_user and raw_app_meta_data ->> 'role' is distinct from p_role::text;
end;
$$;

create function public.admin_list_users()
returns table (id uuid, email text, full_name text, role public.user_role, is_active boolean, created_at timestamptz, last_sign_in_at timestamptz, is_pending boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then perform public.fail('FORBIDDEN'); end if;
  return query select p.id, p.email, p.full_name, p.role, p.is_active, p.created_at, u.last_sign_in_at, u.email_confirmed_at is null
                 from public.profiles p join auth.users u on u.id = p.id order by p.full_name, p.id;
end;
$$;

create function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then perform public.fail('FORBIDDEN'); end if;
  if p_user = auth.uid() then perform public.fail('SELF_CHANGE'); end if;
  if exists (select 1 from public.reservation_requests where requester_id = p_user or reviewed_by = p_user)
     or exists (select 1 from public.request_status_history where changed_by = p_user)
     or exists (select 1 from public.request_documents where uploaded_by = p_user) then
    perform public.fail('USER_HAS_RECORDS');
  end if;
  delete from auth.users where id = p_user;
  if not found then perform public.fail('USER_NOT_FOUND'); end if;
end;
$$;

-- Issuing an access link lets its holder set the password: always leave a trace.
create function public.audit_access_link(p_email text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then perform public.fail('FORBIDDEN'); end if;
  insert into public.audit_log (actor_id, actor_name, action, entity, summary)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'access_link', 'profiles', left(p_email, 200));
end;
$$;

-- Usage per laboratory: approved bookings and weekly classes in a date range. No personal data.
create function public.usage_report(p_from date, p_to date)
returns table (lab_id uuid, lab_code text, lab_name text, approved bigint, pending bigint, attendees bigint, class_blocks bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then perform public.fail('INVALID_RANGE'); end if;
  return query
  select l.id, l.code, l.name,
         count(r.id) filter (where r.status = 'approved'), count(r.id) filter (where r.status = 'pending'),
         coalesce(sum(r.attendees) filter (where r.status = 'approved'), 0)::bigint,
         (select count(*) from public.class_schedules c where c.lab_id = l.id)
    from public.labs l left join public.reservation_requests r on r.lab_id = l.id and r.date between p_from and p_to
   group by l.id order by l.code;
end;
$$;

-- --------------------------------------------------------------- privileges
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
grant execute on function
  public.current_user_role(), public.is_staff(), public.is_admin(), public.can_access_document(text, boolean),
  public.get_availability(date), public.get_lab_schedule(uuid), public.list_reservations_admin(),
  public.search_reservations(uuid, uuid, public.request_status, boolean, text, text, boolean, integer, integer),
  public.list_professors(),
  public.create_reservation_request(uuid, date, smallint, public.reservation_type, integer, text),
  public.approve_reservation_request(uuid), public.reject_reservation_request(uuid, text),
  public.request_justification(uuid, text), public.cancel_reservation_request(uuid),
  public.staff_cancel_reservation(uuid, text),
  public.staff_save_reservation(uuid, uuid, uuid, date, smallint, public.reservation_type, integer, text),
  public.admin_delete_reservation(uuid), public.attach_request_document(uuid, text, text, integer),
  public.ensure_reminders(), public.accept_privacy(),
  public.admin_list_users(), public.admin_update_user(uuid, text, public.user_role, boolean), public.admin_delete_user(uuid),
  public.audit_access_link(text), public.usage_report(date, date)
  to authenticated;
grant execute on function public.get_availability(date), public.get_lab_schedule(uuid) to anon;
