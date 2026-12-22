-- LABFIS · Management: tables, columns, helpers, audit, RLS and storage.
-- Additive: no reservation, user or schedule row is removed.

-- ------------------------------------------------------------------ columns
alter table public.profiles add column is_active boolean not null default true;
alter table public.profiles add column privacy_accepted_at timestamptz;
alter table public.labs add column is_visible boolean not null default true;
alter table public.labs add column notes text check (notes is null or length(notes) <= 500);
alter table public.notifications add column kind text not null default 'info'
  check (kind in ('info', 'new_request', 'approved', 'rejected', 'cancelled', 'changed', 'justification', 'document', 'reminder'));
alter table public.reservation_requests add column justification_note text;
alter table public.reservation_requests add column justification_requested_at timestamptz;

create unique index notifications_one_reminder on public.notifications (user_id, request_id) where kind = 'reminder';
create index notifications_unread_idx on public.notifications (user_id) where not read;
create index notifications_request_idx on public.notifications (request_id);
create index reservation_requests_date_idx on public.reservation_requests (date, slot_id);

-- ------------------------------------------------------------------- tables
create table public.careers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{2,12}$'),
  name text not null check (length(btrim(name)) between 2 and 120),
  created_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  career_id uuid not null references public.careers (id) on delete restrict,
  code text not null check (code ~ '^[A-Z0-9-]{3,12}$'),
  name text not null check (length(btrim(name)) between 2 and 160),
  semester smallint check (semester between 1 and 10),
  created_at timestamptz not null default now(),
  unique (career_id, code)
);

alter table public.class_schedules add column subject_id uuid references public.subjects (id) on delete restrict;
alter table public.class_schedules add column group_label text check (group_label is null or length(group_label) <= 20);
create index class_schedules_subject_idx on public.class_schedules (subject_id);

-- Weekly blocks where classes and exams are not allowed and any other event needs written permission.
create table public.cultural_blocks (
  weekday smallint not null check (weekday between 1 and 7),
  slot_id smallint not null references public.time_slots (id),
  label text not null default 'Jueves cultural' check (length(btrim(label)) between 2 and 60),
  primary key (weekday, slot_id)
);
insert into public.cultural_blocks (weekday, slot_id) values (4, 3); -- Thursday 11:00-13:00

create table public.request_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.reservation_requests (id) on delete cascade,
  path text not null unique,
  file_name text not null check (length(file_name) between 1 and 160),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  uploaded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index request_documents_request_idx on public.request_documents (request_id);
create index request_documents_uploader_idx on public.request_documents (uploaded_by);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,           -- no FK: the trail survives the deletion of the account
  actor_name text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  changes jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);

-- ------------------------------------------------------------------ helpers
create or replace function public.today_local() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Guayaquil')::date; $$;

create or replace function public.fail(p_code text) returns void
language plpgsql set search_path = ''
as $$ begin raise exception '%', p_code using errcode = 'P0001'; end; $$;

-- A deactivated account has no role, so every policy and RPC stops trusting it immediately.
create or replace function public.current_user_role() returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() and is_active; $$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_user_role() in ('admin', 'lab_manager'), false); $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_user_role() = 'admin', false); $$;

create function public.is_cultural_block(p_date date, p_slot smallint) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.cultural_blocks c
                      where c.weekday = extract(isodow from p_date)::smallint and c.slot_id = p_slot); $$;

-- -------------------------------------------------------------------- audit
create function public.audit_row() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  v_new jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  v_row jsonb := case when tg_op = 'DELETE' then v_old else v_new end;
  v_changes jsonb;
begin
  -- Free text typed by requesters is personal data: record that it changed, never its content.
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, case when k in ('reason', 'rejection_reason', 'justification_note', 'notes')
                                    then '"[texto]"'::jsonb
                                    else jsonb_build_array(v_old -> k, v_new -> k) end)
      into v_changes from jsonb_object_keys(v_new) k where v_old -> k is distinct from v_new -> k;
    if v_changes is null then return null; end if;
  end if;
  insert into public.audit_log (actor_id, actor_name, action, entity, entity_id, summary, changes)
  values (auth.uid(), (select p.full_name from public.profiles p where p.id = auth.uid()),
          lower(tg_op), tg_table_name,
          coalesce(v_row ->> 'id', concat_ws(':', v_row ->> 'lab_id', v_row ->> 'date', v_row ->> 'weekday', v_row ->> 'slot_id')),
          coalesce(v_row ->> 'code', v_row ->> 'email', v_row ->> 'name', v_row ->> 'label',
                   (select l.code from public.labs l where l.id = (v_row ->> 'lab_id')::uuid)),
          v_changes);
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['labs', 'class_schedules', 'lab_unavailability', 'careers', 'subjects',
                           'cultural_blocks', 'profiles', 'reservation_requests'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I
                    for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------- RLS
alter table public.careers enable row level security;
alter table public.subjects enable row level security;
alter table public.cultural_blocks enable row level security;
alter table public.request_documents enable row level security;
alter table public.audit_log enable row level security;

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

-- Public catalogue: anonymous visitors and teachers see visible labs only.
drop policy labs_select on public.labs;
drop policy labs_admin_write on public.labs;
create policy labs_select_public on public.labs for select to anon using (is_visible);
create policy labs_select on public.labs for select to authenticated using (is_visible or (select public.is_staff()));
create policy labs_insert on public.labs for insert to authenticated with check ((select public.is_staff()));
create policy labs_update on public.labs for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy labs_delete on public.labs for delete to authenticated using ((select public.is_admin()));

drop policy time_slots_select on public.time_slots;
create policy time_slots_select on public.time_slots for select to anon, authenticated using (true);

drop policy class_schedules_admin_write on public.class_schedules;
create policy class_schedules_insert on public.class_schedules for insert to authenticated with check ((select public.is_staff()));
create policy class_schedules_update on public.class_schedules for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy class_schedules_delete on public.class_schedules for delete to authenticated using ((select public.is_staff()));

drop policy lab_unavailability_admin_write on public.lab_unavailability;
create policy lab_unavailability_insert on public.lab_unavailability for insert to authenticated with check ((select public.is_staff()));
create policy lab_unavailability_update on public.lab_unavailability for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy lab_unavailability_delete on public.lab_unavailability for delete to authenticated using ((select public.is_staff()));

create policy careers_select on public.careers for select to authenticated using (true);
create policy careers_insert on public.careers for insert to authenticated with check ((select public.is_staff()));
create policy careers_update on public.careers for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy careers_delete on public.careers for delete to authenticated using ((select public.is_staff()));

create policy subjects_select on public.subjects for select to authenticated using (true);
create policy subjects_insert on public.subjects for insert to authenticated with check ((select public.is_staff()));
create policy subjects_update on public.subjects for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy subjects_delete on public.subjects for delete to authenticated using ((select public.is_staff()));

create policy cultural_blocks_select on public.cultural_blocks for select to authenticated using (true);
create policy cultural_blocks_insert on public.cultural_blocks for insert to authenticated with check ((select public.is_admin()));
create policy cultural_blocks_delete on public.cultural_blocks for delete to authenticated using ((select public.is_admin()));

drop policy requests_select on public.reservation_requests;
create policy requests_select on public.reservation_requests for select to authenticated
  using (requester_id = (select auth.uid()) or (select public.is_staff()));

drop policy history_select on public.request_status_history;
create policy history_select on public.request_status_history for select to authenticated
  using ((select public.is_staff()) or exists (
    select 1 from public.reservation_requests r where r.id = request_id and r.requester_id = (select auth.uid())));

create policy request_documents_select on public.request_documents for select to authenticated
  using ((select public.is_staff()) or exists (
    select 1 from public.reservation_requests r where r.id = request_id and r.requester_id = (select auth.uid())));

drop policy notifications_select on public.notifications;
drop policy notifications_update on public.notifications;
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy audit_log_select on public.audit_log for select to authenticated using ((select public.is_admin()));

-- Grants: least privilege. Anonymous visitors never see internal notes.
revoke all on public.careers, public.subjects, public.cultural_blocks, public.request_documents, public.audit_log
  from public, anon, authenticated, service_role;
revoke all on all tables in schema public from anon;
grant select (id, code, name, building, floor, room, capacity, computers_count, has_projector, software, extra_equipment, is_visible)
  on public.labs to anon;
grant select on public.time_slots to anon;
grant select, insert, update, delete on public.careers, public.subjects to authenticated;
grant select, insert, delete on public.cultural_blocks to authenticated;
grant select on public.request_documents, public.audit_log to authenticated;

-- ------------------------------------------------------------------ storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-documents', 'request-documents', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Path contract: <owner uid>/<request id>/<random>.pdf
create function public.can_access_document(p_name text, p_write boolean) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.reservation_requests r
     where r.id::text = split_part(p_name, '/', 2)
       and split_part(p_name, '/', 1) = r.requester_id::text
       and public.current_user_role() is not null
       and case when p_write then r.requester_id = auth.uid() and r.status = 'pending'
                else r.requester_id = auth.uid() or public.is_staff() end);
$$;

create policy request_documents_read on storage.objects for select to authenticated
  using (bucket_id = 'request-documents' and public.can_access_document(name, false));
create policy request_documents_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'request-documents' and public.can_access_document(name, true));
