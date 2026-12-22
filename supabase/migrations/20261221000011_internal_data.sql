-- LABFIS · Internal notes and hidden laboratories stay internal, also for people calling the API directly.

-- Notes are written by staff for staff: other signed-in users could read them on visible laboratories.
revoke select on public.labs from authenticated;
grant select (id, code, name, building, floor, room, capacity, computers_count, has_projector, software, extra_equipment, is_visible, created_at)
  on public.labs to authenticated;
create function public.list_lab_notes() returns table (lab_id uuid, notes text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then perform public.fail('FORBIDDEN'); end if;
  return query select l.id, l.notes from public.labs l where l.notes is not null;
end;
$$;
revoke all on function public.list_lab_notes() from public, anon, authenticated;
grant execute on function public.list_lab_notes() to authenticated;

-- Timetable and closures follow the visibility of their laboratory (the subquery applies the policy of labs).
drop policy class_schedules_select on public.class_schedules;
create policy class_schedules_select on public.class_schedules for select to authenticated
  using (lab_id in (select l.id from public.labs l));
drop policy lab_unavailability_select on public.lab_unavailability;
create policy lab_unavailability_select on public.lab_unavailability for select to authenticated
  using (lab_id in (select l.id from public.labs l));
