-- What a practice coaches, as a list: it decides which parts of Practice they see. Hidden things are kept, not deleted.
-- Null until they've chosen, which shows everything. Takes over from workspaces.offers (training, nutrition or both),
-- which stays until nothing running reads it.
alter table public.workspaces add column coaches text[]
  check (cardinality(coaches) > 0 and coaches <@ array['strength', 'conditioning', 'macros', 'detail', 'supplements']);

-- Everyone keeps all they can see now.
update public.workspaces set coaches = case offers
  when 'training' then array['strength', 'conditioning']
  when 'nutrition' then array['macros', 'detail', 'supplements']
  else array['strength', 'conditioning', 'macros', 'detail', 'supplements'] end;
