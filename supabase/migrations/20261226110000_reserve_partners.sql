-- ourpractice.co/partners is now one of the website's own pages.
-- Keep this list in step with RESERVED_HANDLES in apps/app/src/lib/handle.ts.
create or replace function public.handle_reserved(p_handle text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(p_handle) = any (array[
    'about','account','admin','api','app','apps','auth','billing','blog','careers','contact',
    'cookies','dashboard','docs','dpa','help','home','index','join','legal','login','logout',
    'mail','news','onboarding','p','partner','partners','practice','press','pricing','privacy','profile','security',
    'settings','signin','signup','status','support','team','terms','www'
  ]);
$$;
