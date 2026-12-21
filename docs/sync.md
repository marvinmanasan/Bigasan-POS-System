# Offline use and Supabase

The device saves each change in IndexedDB before showing success. IndexedDB is storage kept by the browser on this device. The production web app also stores its own files so the same browser can reopen it offline after the first successful online load.

## Turn on cloud saving

1. Create or choose a Supabase project dedicated to fictional demo data.
2. Run the SQL files in [supabase/migrations](../supabase/migrations) once in filename order. Projects with the initial table only need the two later migrations. Apply them before upgrading the app.
3. In the project's authentication settings, enable anonymous sign-ins. An anonymous sign-in creates an isolated account behind the scenes. This demo does not ask for an email address or password. Consult [Supabase's anonymous sign-in guide](https://supabase.com/docs/guides/auth/auth-anonymous) for dashboard settings and abuse prevention.
4. Copy `.env.example` to `.env.local`. Enter the project's URL and publishable client key in the matching fields. Use the public client key only. Never put a server secret or service role key in the web app.
5. Start the app again. If using a production build, rebuild after changing these values. Open the app on the checkout device and wait for **Online · All saved**.
6. Confirm the new row in the project's `demo_snapshots` table. It should have an owner, a device, a positive revision, and fictional demo data. See [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) for how the owner policies protect rows.

Without both settings the app saves locally and displays a grey **Saved on this device** badge while connected. Settings still says **On this device · Cloud not set up**. That mode is fully usable for local checkout. It uploads nothing.

## When cloud sign-in is busy

If Supabase limits anonymous sign-ins with HTTP 429, the status reads **Saved here · Cloud busy**. Keep the same browser open. Local sales still work. The first pause lasts at least one minute. Repeated limits in the same session double the pause up to five minutes. A longer server delay takes priority. Tabs and reloads share the deadline when browser storage permits. Automatic retries resume after the pause. Wait for **Online · All saved** before relying on recovery.

Routine Playwright tests use an isolated local build. Only the hosted checks for reconnect, inventory and recovery need Supabase. Those checks use four fresh anonymous profiles in a full run. Repeated runs can still reach the provider limit.

## What happens when the connection drops

- The app saves the whole updated ledger locally in one transaction. A sale and its stock deduction become visible together.
- The cloud copy is a snapshot of that ledger. Every local commit increments its revision, which works like an edition number. Replaying an accepted revision returns the same revision without writing it again. A delayed upload cannot overwrite a newer revision.
- The app retries when it reconnects, regains focus, or sits open online. It also retries on reopen. A delivery, sale, or payment made offline appears in the next accepted snapshot.
- Restoring demo data creates a newer revision with the fictional starting state. The sample dates are refreshed relative to the current Manila date. A delayed pre-reset upload cannot replace an accepted reset. While the app is offline, the cloud may still show the earlier revision until the restore uploads.

## Verify against your cloud project

1. Prepare the app online and note the current cloud revision. Open the production app on localhost or HTTPS so its offline files can load.
2. Disconnect the checkout device. Complete 20 fictional sales within available stock, then reload without internet. Check the 20 sale receipts and remaining stock.
3. Reconnect and wait for **Online · All saved**. Inspect the single latest row in Supabase. It should include all 20 new sale IDs once each and the same stock shown on the device.
4. Go offline and reconnect again. Confirm the cloud revision and sale count remain unchanged. Restore demo data and repeat the reconnect. Old sales should stay gone after the newer reset revision uploads.
5. Open the app in a separate browser profile and wait for its own isolated demo row. Direct reads made as that signed-in identity should expose only its own row. The SQL Editor has elevated access, so it is suitable for comparing the two rows, rather than testing a shopper's access.

## Prepare recovery before a device is lost

1. Wait for **Online · All saved**. In Settings choose Recovery Code, then Create New Code. This invalidates any earlier code for this copy.
2. Save the 64-character code in a password manager outside the browser. Anyone with this code can retrieve the copy. Keep it out of screenshots, chat and Git.
3. Stop sales on the old device. Open the configured app in a fresh browser profile. Before recording any changes, open Settings and choose Recover Records. Enter the code, select Preview Backup, check the time, receipt count and weight, then choose Confirm Recovery.
4. Check the recovered stock and receipts. Wait for online saving, then generate a new code on the new browser. A new browser identity gets an independent copy. The old code still references the original profile's copy. Do not sell on both devices.

A changed preview must be reviewed again. Recovery is blocked on a used profile to avoid replacing local work. **Restore Demo Data** resets the current copy, including its online data after upload. Recovery cannot roll back an intentional reset. The server keeps a digest of the code in a private schema. Reading a backup requires an authenticated session and the code.

## Uploads and tabs

The initial upload, a recovery, a reset or a checkpoint mismatch sends a complete copy. Routine uploads send the current rice list, new customers, receipts, payments, movements and reversed receipts. PostgreSQL checks the device and base revision before applying changes. Repeated uploads do not duplicate sales. The database still stores a complete copy.

Idle tabs refresh through browser messages and on focus. A tab with a draft or dialog warns if another tab saved a change. Close the dialog or discard the outdated draft to review current data. A transaction-level revision check prevents stale saves even if notifications fail.

## Limits

- Use one active checkout browser profile. Recovery does not merge devices. Without a previously saved code, a lost anonymous session may be unrecoverable.
- Clearing browser data removes local records and may remove access to the anonymous account. Treat this as a fictional demo and keep the same profile during the presentation.
- Sync runs while the app is open. A device left offline or closed may have newer records than the cloud copy.
- The automated store tests exercise IndexedDB and retry behavior using a test uploader. Use the steps above to verify the separate hosted Supabase connection.
