# Cross-device learning-data sync

Use authenticated HTTPS endpoints backed by the local XAMPP MySQL studyai database. Database credentials remain in ignored .env.local. Users are identified by the verified Google session subject, never by a submitted email or user ID. Local prototype accounts must sign in with Google to sync. Do not expose MySQL or passwordless FTP through the public tunnel.

Keep IndexedDB as the working offline database. Sync all 21 learning tables at sign-in, every 30 minutes while the app is open, on reconnect/focus when due, and on explicit Sync Now. Closed or suspended browsers cannot reliably execute a 30-minute job; overdue sync resumes on return. Server records use per-user monotonic revisions and persistent deletion tombstones. Local snapshots detect edits and deletes, including tables without updatedAt. Persist pending operations before sending them so retries are idempotent. Server transactions serialize each user's revisions. Stale concurrent edits create recoverable conflict copies instead of silently overwriting the current remote version.

C:/studyai stores content-addressed media for saved summaries. MySQL stores learning records and media references. The server reads and writes the local bucket directly; clients use authenticated HTTPS. Back up the database and bucket together. Existing local-only data is not merged by matching email. Offer an explicit import of a selected local workspace into the signed-in Google account, remapping record IDs and relations so originals remain intact.

Validation covers two independent local databases, create/update/delete transfer, retries, conflicting offline changes, user isolation, media round trips, migration from existing IndexedDB, and the 30-minute schedule. The XAMPP host and app/tunnel must stay running for other devices to connect.

## Using sync

Open Data Management and choose **Sync Now** to upload and download immediately. The status shows the last successful sync and connection errors. On another device, open the same application URL and sign in with the same Google account; the initial download completes before learning pages open. Offline edits remain in IndexedDB for retry. Browser storage and server data are separate: wiping local storage does not delete the server copy.

For pre-existing prototype data on the same browser/origin, choose its local workspace and **Copy local data and sync**. This copies learning records with new IDs and updates relationships, preserving originals. It does not replace the Google profile or dashboard preferences. Import once to avoid duplicate copies. Other browser origins require a backup transfer first.

Conflicts appear with a preview and **Restore saved edit** / **Keep current version** choices. The current server version wins automatically; the incoming conflicting edit is retained until resolved. A record is the unit of conflict resolution, not an individual field.

## Operations and limits

Set MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD and STUDYAI_STORAGE_DIR in `.env.local`, then restart Next.js. No database credentials belong in NEXT_PUBLIC variables. The database user needs SELECT, INSERT, UPDATE and CREATE permissions (DELETE is used by isolated integration-test cleanup). Four InnoDB tables are created automatically. Runtime learning records and account authentication use separate stores: preserve `.data/auth.sqlite` and AUTH_SECRET alongside MySQL and the media bucket when moving the server.

Each record supports up to 4 MiB including inline media; oversized records produce an actionable sync error. Uploads batch at most 100 records; downloads paginate by revision and size. Operation receipts and tombstones are retained for retry and offline-device safety. They must not be purged casually. Orphan media from rolled-back writes may remain; no automatic destructive cleanup runs. Restore database and bucket backups together. A server revision older than a client's cursor stops sync rather than overwriting newer local history; export local data before administrator-led recovery.

Run `npm run test:sync` with XAMPP running and configured `.env.local`. It uses random isolated account IDs, two fake IndexedDB devices, real MySQL, and a temporary media folder, then removes only its own SQL rows. Authentication and quota regressions use `npm run test:auth` and `npm run test:quota`.
