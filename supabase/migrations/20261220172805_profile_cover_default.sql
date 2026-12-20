-- The profile's "background" setting now styles its cover. The website's profile has a gridded
-- cover, so that's the default. Nobody could have picked a background yet (the editor wasn't
-- deployed), so every 'dots' is the old default: move those to 'grid' too.
alter table public.workspaces alter column profile_background set default 'grid';
update public.workspaces set profile_background = 'grid' where profile_background = 'dots';
