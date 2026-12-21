# Bigasan POS project history

## 1. The shop and the pitch

One owner, one shop and one checkout browser set the scope. The owner needs to see today's sales, remaining rice and unpaid balances immediately. The first screen is the store overview. Sell Rice is the main action. Stock, Credit, Sales History and Settings use familiar labels. The original term “Utang” became Credit throughout the interface. All names and transactions are fictional.

The [five-minute walkthrough](demo.md) opens with a two-gantang sale. The shop's gantang is 2.25 kg. Sack weights, prices and warning thresholds vary by rice. A cash receipt shows change. A credit receipt increases the customer's balance. A later installment reduces that balance without touching stock. [Business rules](ledger.md) explain conversions, rounding and cancellation.

## 2. Initial working demo

The first implementation in `2431daf` combined a React and TypeScript checkout with browser storage, an offline app shell and Supabase. A hosted-only page would depend on shop connectivity. One installable web app keeps the same checkout on Windows and Android and supports local saving. A separate native client would require another build and release process.

The owner can show receipts, review prior sales, enter deliveries and restore fictional starting data after confirmation. The [architecture](architecture.md) maps the code. The [setup guide](../README.md) covers Windows, installation and the distinction between local and hosted use.

## 3. Reliability and recovery

The [first audit](self-audit.md) led to `5c566fe`. Updates included explicit recovery on a fresh profile, incremental uploads, retry protection, checks against stale tabs, customer-name conflicts, receipt pagination and Manila day rollover. The [recovery guide](sync.md) explains the private code, preview checks and limits. A sample reset replaces the local ledger. Recovery brings a saved ledger into a fresh profile. Neither operation merges devices.

## 4. Faster checkout and inventory management

The cashier's keypad sketch and the existing checkout informed the design. The goal was a calm, readable and predictable counter during a rush. The same green, ivory, type, control heights and shadows carry through the new controls. The shared keypad is optional. Quantity starts empty. Shortcuts add to the typed quantity, while cash presets set the full amount. Manual input, wholesale pricing, mixed baskets and Credit remain available.

Stock now supports new varieties, opening weights, deliveries, reviewed removals with reasons, an activity log and reversible archiving at zero stock. A cancelled sale can reactivate a variety when rice returns. The [first checkout review](checkout-stock-audit.md) covers input validation, keypad movement and phone layout. The [second audit](counter-review.md) traces incomplete mixed baskets, corrected exact payments and malformed stock input.

## 5. Audit closeout

All seven follow-up findings have code and test coverage. Cloud sign-in pauses after throttling and local browser tests are isolated. Recovery validates movement directions. Keyboard focus skips unavailable rice. Archived duplicates point to restoration. The keypad respects selections. Movement names survive renaming. Stock search works in Active, Archived and Activity.

See the [verification record](verification.md) for test commands, screenshot gallery and limits. Existing shop records require no reset or new SQL migration for these changes. Finish any open sale before refreshing the installed app. Close all old app windows, reopen online and verify the Stock search field appears.

## What remains outside this demo

Physical Android installation and a timed first-time cashier trial remain pending. Before use with real customers, address staff access, privacy, receipt requirements, device loss and reconciliation of competing sales. Additional branches and simultaneous checkout devices require a different stock ownership model. The demo takes no real payments.
