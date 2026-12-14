-- Profile addresses live at ourpractice.co/<handle>, beside the website's own pages.
-- Keep this list in step with RESERVED_HANDLES in apps/app/src/lib/handle.ts.
create or replace function public.handle_reserved(p_handle text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(p_handle) = any (array[
    'about','account','admin','api','app','apps','auth','billing','blog','careers','contact',
    'cookies','dashboard','docs','dpa','help','home','index','join','legal','login','logout',
    'mail','news','onboarding','p','practice','press','pricing','privacy','profile','security',
    'settings','signin','signup','status','support','team','terms','www'
  ]);
$$;

alter table public.workspaces
  add constraint workspaces_handle_not_reserved check (not public.handle_reserved(handle::text));

create or replace function public.handle_available(p_handle text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not public.handle_reserved(trim(p_handle))
     and not exists (select 1 from public.workspaces where handle = lower(trim(p_handle)));
$$;
