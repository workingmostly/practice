-- The training and nutrition apps a practice works with, by the values in lib/clients (hevy, strong, myfitnesspal...).
alter table public.workspaces add column apps text[] not null default '{}'
  check (cardinality(apps) <= 30 and array_position(apps, null) is null);
