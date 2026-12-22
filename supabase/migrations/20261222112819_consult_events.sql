-- A consult: a first call or meeting with someone thinking about coaching.
alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('session', 'check_in', 'consult', 'other'));
