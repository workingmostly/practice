# Backups

`scripts/backup.mjs` saves an encrypted copy of the live data to a Mac once a day. It's a stopgap for Supabase's free
plan, which has no backups. On a paid plan, use Supabase's own as well.

- **What's in it:** every table, the accounts, and uploaded files (photos, certificates).
- **What isn't:** coaches' Google Calendar connections, which are kept in Supabase's vault (they'd reconnect), and
  anything held by Stripe. The tables' structure is in `supabase/migrations`.
- **Where:** `~/Practice Backups`, kept for 28 days. The privacy policy promises 30 at most, so don't copy them elsewhere
  without deleting them on time.
- **Locked with:** AES-256. The password is in the Mac's Keychain and in 1Password as "Practice backups". Without it,
  nobody can open them.
- **If it stops:** after two days without one, a notification says so. The log is in
  `~/Library/Application Support/Practice Backup/log.txt`.

| Command | |
|---|---|
| `node scripts/backup.mjs setup` | Set it up, or change the Supabase key. Run it again after changing the script |
| `node scripts/backup.mjs now` | Back up now |
| `node scripts/backup.mjs list` | What there is |
| `node scripts/backup.mjs open` | Unlock the newest into a folder. Add a file's name for an older one |
| `node scripts/backup.mjs password` | Copy the password |
| `node scripts/backup.mjs remove` | Stop the daily backups |

## Restoring
**One thing was deleted by mistake:** `open` the backup, find it in `tables/`, and put just those rows back.

**Everything is gone:**
1. Make a new Supabase project and run everything in `supabase/migrations`, in order.
2. `open` the backup, then run its `restore.sql` in the new project.
3. Upload `files/` to Storage, each folder to the bucket of the same name.
4. Point the app's Supabase settings in Vercel at the new project, and set up Google sign-in and the emails there again.
5. Delete the opened folder: it isn't encrypted.

`apps/app/test/backup.test.ts` backs up a made-up practice and restores it into an empty database, so it fails if a
change to the tables would break this. It doesn't cover steps 3 and 4.
