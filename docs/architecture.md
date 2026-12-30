# Architecture and decisions

## In plain English

A cashier needs one dependable record when the internet cuts out. Imagine a notebook at the counter. Each sale fills in one receipt and changes stock on the same page. The app saves that page locally before reporting success. When connected it sends an updated copy to Supabase with an edition number. The cloud rejects older editions and ignores repeat deliveries.

For example, selling two gantang moves Dinorado from 100 kg to 95.5 kg. Uploading the same records five times still leaves 95.5 kg. The automated browser run checked the cloud copy after repeated reconnects.

## Implementation map

| File                | Responsibility                                                              |
| ------------------- | --------------------------------------------------------------------------- |
| src/main.tsx        | Navigation, dashboard, history, receipts, confirmations and status          |
| src/Checkout.tsx    | Retail or wholesale basket, ordering, cash change and credit                |
| src/Forms.tsx       | Deliveries, settings per rice variety, credit and installments              |
| src/ledger.ts       | Pure calculation and validation functions, fictional opening records        |
| src/format.ts       | Peso display, kilograms and Manila day boundaries                           |
| src/store.ts        | IndexedDB transactions, subscriptions, anonymous authentication and uploads |
| src/merge.ts        | Joins the changes of several devices, with notices for the owner            |
| src/shopCloud.ts    | Sign-in and requests for a shared shop                                      |
| src/Sharing.tsx     | Account form in Settings                                                    |
| src/Notices.tsx     | What the owner should check, shown on Home                                  |
| src/Reports.tsx     | Sales, profit, expenses, day closings and CSV export                        |
| src/Insights.tsx    | Report charts with a one-sentence finding each                              |
| src/reportData.ts   | Calculations behind the reports, charts and CSV files                       |
| src/demoHistory.ts  | Nine weeks of generated fictional records for the demo                      |
| src/Settings.tsx    | Store details, PIN, language, first screen, backup file and shop setup      |
| src/file.ts         | Backup file format, without the PIN                                         |
| src/i18n.ts         | Filipino phrases and translated error messages                              |
| .github/workflows   | Lint, format, unit, build and browser checks on every pull request          |
| src/mode.ts         | Tells the browser demo and the installed app apart                          |
| desktop, android    | The installed apps around the same screens                                  |
| supabase/migrations | PostgreSQL owner policies and versioned write function                      |
| vite.config.ts      | React, Tailwind, PWA manifest and service worker file caching               |
| public              | Original rice-field illustration, logo and install icons                    |
| src/*.test.ts, e2e  | Business, persistence, database and browser tests                           |

## Why this approach

React and TypeScript share one interface across screen sizes. Dexie wraps IndexedDB, the browser's persistent storage. A service worker caches the built application separately from the shop records. This lets the app reopen offline after a completed initial load.

The original planning model described separate business tables. The demo keeps those relationships inside one versioned JSON snapshot per anonymous account. A single local transaction commits each receipt, inventory movement and customer change together. PostgreSQL stores the newest complete copy in one row. That avoids partial uploads and duplicate deductions while the ledger is small. A new action increments the local revision. An upload retry reuses it. An interrupted upload resumes from the newest local revision the next time the app runs online.

Without a shared shop, the sync direction is device to cloud. The browser remains authoritative. Avoid multiple active tabs, concurrent cashiers and shared account sessions. Whole snapshots grow with history. A larger business needs separate shop, employee, device, product, sale, line, payment and movement records, unique operation IDs, server validation, recovery and an explicit policy for competing offline sales.

## Shared shop

A device that signs in shares one shop with the owner's other devices. The server stores numbered changes and an occasional full copy. It does not know the business rules. Every device replays the changes in number order through the same `merge` function, so all of them reach the same records. Changes that are not online yet are applied on top. See [the sync guide](sync.md) for the rules.

IndexedDB holds a full copy, a list of later changes and a small head record. A save writes one change, not the whole ledger. After 200 changes the full copy is written again.

`e2e/cloud.ts` is a local stand-in for Supabase. It runs the real SQL files in PGlite, so the two-device browser tests need no internet.

## Installed apps

`npm run build:app` builds the same screens for Windows and Android into `dist-app`. That version starts at a lock screen, starts empty, and encrypts what it writes and sends. Electron and Capacitor add only a window, a device secret, backup files and printing. [Installed app and security](security.md#how-it-works) lists the files and the encryption.

## Privacy and maintenance

Anonymous authentication keeps each profile's records separate through row-level security. It does not verify employee identity. Users can edit their own test data. Public rollout would require abuse controls for anonymous sign-ups, retention rules and secure recovery. Never place server credentials in Vite client variables. The generated app includes the publishable key by design.

The build pins a patched glob version under workbox-build to remove audit findings. Keep the production PWA build and offline reopen test in dependency upgrade checks. A new version downloads in the background when the app opens, and appears the next time the app opens or refreshes. It never reloads the page during a sale.

Reports ask for the day of every sale, so format.ts counts Manila days with arithmetic and makes each date formatter once. Use `day`, `stamp` and `dateFormat` from that file instead of `toLocaleDateString` in lists.

## Reliability update

The [audit](self-audit.md) records the original findings. The [recovery guide](sync.md) covers incremental uploads and explicit recovery. Recovery.tsx and backup.ts handle confirmation and validation. changes.ts builds incremental uploads. summary.ts aggregates customer balances in one pass. History displays 30 transactions at a time. A Manila midnight timer and focus refresh keep daily totals current. Receipt and device IDs use the same random-byte generator.

## Checkout and stock update

The cash field distinguishes manually entered cash from Exact amount, which belongs to a particular total. The shared keypad edits the selected range and restores the insertion point after React renders. Its preference is stored locally outside the shop backup.

Stock.tsx filters each view by variety. Activity matches the saved movement name or current variety name before applying its 20-row display limit. A fallback name on the variety preserves older movement labels without rewriting uploaded records. These additions work with the existing snapshot and incremental upload format.

The [project history](history.md) links the milestones and checks.

## Release 0.1.0

Initial private portfolio demo. The customer balance feature is labeled **Credit** throughout. The release includes the shop owner demonstration, Supabase setup, test evidence and screenshots. Real payments, receipts for tax reporting, public hosting, and direct printer support remain outside scope.
