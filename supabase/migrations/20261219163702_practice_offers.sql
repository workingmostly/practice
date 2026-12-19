-- What a practice coaches. It decides which Library pages (Training, Nutrition) and which
-- client tabs and columns the coach sees. Existing practices see both, as before.
alter table public.workspaces
  add column offers text not null default 'both' check (offers in ('training', 'nutrition', 'both'));
