# Verification record

Tested on Windows with Node 24 and Chromium using the production PWA build. All amounts and names are fictional.

## Repeat the checks

Run the setup and check commands in the [README](../README.md). To require a real Supabase acknowledgement and check its stored contents, use the PowerShell commands below after configuring .env.local and rebuilding. Stop any older server on port 4173 first if it serves a different folder.

```powershell
$env:LIVE_SYNC = '1'
npm.cmd run e2e
Remove-Item Env:LIVE_SYNC
```

With LIVE_SYNC unset, 46 scenarios run locally and the hosted recovery test is skipped. The local project builds into `.tmp/test-local` on port 4196 with the Vite cloud variables excluded. With LIVE_SYNC enabled, the tagged cases use port 4173 and the others remain local. Build the configured app before starting. A full run uses four fresh Supabase profiles. The screenshot script also opens a fresh profile on 4173.

The test opens isolated browser profiles. Its restore and failed-save tests affect only those new profiles. A configured cloud run leaves test accounts and their fictional snapshots in the project. Without LIVE_SYNC, the browser test still exercises offline reopening but skips assertions against the hosted database.

## Latest results

Version 0.2.2, checked on 30 December 2026.

| Scope                              | Observed                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, ESLint, Prettier, Vite | Passed                                                                                                                                |
| Vitest                             | 116 tests passed                                                                                                                      |
| Browser                            | 46 passed, 1 hosted case skipped                                                                                                      |
| Windows app                        | 6 tests passed. The installer installs, opens, refuses changed files and leaves the records when removed                              |
| Android app                        | Passed on an Android 15 emulator, including a saved backup file and a restart                                                         |
| Whole day in a new shop            | Setup, cash, GCash, credit, undo, payment, delivery, expense and closing, on Windows and Android                                      |
| Real Supabase project              | Two desktop apps shared one encrypted shop. Without a sign-in nothing could be read, and one account could not read or change another |

The shared shop was not tested from an Android device, and nothing was tested on a physical phone or printer.

GitHub runs the same checks, without the real Supabase project, on every pull request. The desktop tests use `npm run build:app` with the address `http://localhost:4199` and the key `test-key`, then `npm run desktop:test`.

## Earlier results

| Scope                    | Observed                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript, ESLint, Vite | Strict type check, lint and production build passed. The generated service worker precached the application and local artwork. |
| Vitest                   | 30 tests across business rules, storage, SQL and audit regressions passed.                                                     |
| Browser                  | All 17 passed in one run with LIVE_SYNC enabled. 14 were local and three used Supabase.                                        |
| Dependencies             | npm audit reported zero known vulnerabilities at the time checked.                                                             |

### Business rules

- T01–T10 cover 2 gantang, fractional quantities, configured sack sizes, retail and wholesale prices, invalid amounts, short cash and original receipts after edits.
- T11–T20 cover 95.5 kg after the cash sale, combined-line stock limits, the low-stock threshold, credit and installment amounts, overpayment rejection, reversal history and overlapping saves.
- T21–T30 cover offline reload, reconnect, lost acknowledgements, interrupted uploads, two resets, owner isolation, unauthorized reads and failed local saves. The store tests use an isolated IndexedDB implementation and PostgreSQL via PGlite. The browser test also reads the live Supabase row with the checkout identity. It does not log credentials.

The hosted test started with six sample receipts, sold 2 gantang for ₱270, sold 10 kg on credit for ₱600, and collected ₱200. Stock remained 85.5 kg after payment. Twenty offline sales of 1 kg each left 65.5 kg. A new offline tab showed the same weight. After reconnecting and toggling the connection five more times, the hosted row contained **28 distinct sale IDs**, **65,500 grams** of Dinorado and the **₱200** installment at revision **24**. An unauthenticated read failed. Cancellation, delivery and restore checks followed.

The second test changed a sack to 25 kg, navigated with Enter, blocked overselling and calculated a mixed wholesale order of ₱1,451. It removed the saved row in a disposable profile to confirm that failed writes show an error without a success receipt.

### Layout review

T31–T38 include both automated and manual checks. With the preview running, use `node e2e/screens.mjs` to refresh the screenshots below. The script checks document width at 360, 390, 1024, 1366 and 1920 px. The captured desktop view uses a 1366 × 768 viewport with full-page screenshots. Mobile uses a 390 × 844 viewport.

| Screen        | Desktop                                   | Mobile                                                                   |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------ |
| Home          | [Desktop](screens/home-1366.png)          | [Mobile](screens/home-390.png)                                           |
| Checkout      | [Desktop](screens/sell-rice-1366.png)     | [Mobile](screens/sell-rice-390.png) · [Payment](screens/payment-390.png) |
| Stock         | [Desktop](screens/stock-1366.png)         | [Mobile](screens/stock-390.png)                                          |
| Keypad        | [Desktop](screens/keypad-1366.png)        | [Mobile](screens/keypad-390.png)                                         |
| New variety   | [Desktop](screens/new-rice-1366.png)      | [Mobile](screens/new-rice-390.png)                                       |
| Remove stock  | [Desktop](screens/remove-stock-1366.png)  | [Mobile](screens/remove-stock-390.png)                                   |
| Find rice     | [Desktop](screens/find-rice-1366.png)     | [Mobile](screens/find-rice-390.png)                                      |
| Activity      | [Desktop](screens/activity-1366.png)      | [Mobile](screens/activity-390.png)                                       |
| Credit        | [Desktop](screens/credit-1366.png)        | [Mobile](screens/credit-390.png)                                         |
| Sales history | [Desktop](screens/sales-history-1366.png) | [Mobile](screens/sales-history-390.png)                                  |
| Reports       | [Desktop](screens/reports-1366.png)       | [Mobile](screens/reports-390.png)                                        |
| Settings      | [Desktop](screens/settings-1366.png)      | [Mobile](screens/settings-390.png)                                       |

The first phone review found a split rice name, a crowded quantity control and a wrapped sack weight. The revised layout removes repeated decorative icons, groups the dashboard totals, labels Edit explicitly and reserves checkout space for the total and payment action. The style sheet uses shared shadow levels for controls, panels, actions and dialogs. Touch and keyboard feedback stays short. Reduced-motion preferences disable animations.

See the [checkout and stock review](checkout-stock-audit.md) for the five additional browser cases, three inventory tests and screenshots.

## Earlier counter follow-up

The [follow-up review](counter-review.md) adds three regression tests and a touch walkthrough. The hosted suite passed 12 of 14 initially. After an HTTP 429 on anonymous sign-in, the offline pitch and fresh-browser recovery passed in separate unchanged runs with LIVE_SYNC enabled. A separate build with cloud settings omitted passed all 13 local cases. The hosted recovery case only runs with LIVE_SYNC enabled.

## Final audit checks

The [seven fixes](counter-review.md#remaining-seven-findings-resolved) add tests for sign-in backoff, malformed movements, stable activity names, focus on available stock, caret editing, archived duplicates and search. The hosted run confirmed the removal name and weight, offline receipt uniqueness and successful recovery after rejecting stale or incorrect codes. A separate touch replay completed the two-gantang sale at all five widths. The last visual pass widened the phone search field and kept each activity timestamp together.

## Earlier audit follow-up

All six original Playwright scenarios passed with LIVE_SYNC enabled. A second profile rejected an incorrect code and a stale recovery preview. It then recovered seven receipts and 99 kg of Dinorado, reloaded successfully, and refused another restore over used records. The reconnect test verified an incremental upload of just the 20 new receipts. A database test reconstructed a mixed update including a reversal, new customer, credit sale and installment. The 10,000-receipt fixture kept a one-sale update below 2,500 bytes and below 1% of the full JSON size.

Two tabs refreshed idle views while preserving an active draft. The history test reached the 31st receipt and verified an open dashboard reset its daily figures at Manila midnight. Credit balances carried over. Duplicate product names, clock changes and customer-name conflicts have regression tests.

Chrome on an Android API 37 emulator showed the [numeric keyboard](screens/android-keyboard.png) with the action still accessible. The initial HTTP preview exposed an unavailable randomUUID function. After switching to the existing random-byte generator, repeating the two-gantang sale produced the [correct receipt](screens/android-receipt.png) and online acknowledgement. This HTTP emulator check covered checkout only. Chromium on localhost covered offline reload.

## Still to verify on hardware

Use an Android phone on HTTPS. Install the app, open the numeric keyboard, check that payment controls remain reachable, then relaunch in airplane mode. With a first-time cashier, time one basic sale against the 30-second goal. No physical Android, real cashier timing, full accessibility certification or public deployment is claimed. Browser offline emulation is the only simulated part of the hosted connectivity test.
