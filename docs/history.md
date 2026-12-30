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

## 6. Demo ready for the owner

A full review of the business and the software led to this release. Number keys no longer change the chosen rice while typing a quantity. Close Today counts refunds and deliveries paid from the drawer. The PIN hides cost and profit on every screen and locks by itself. Deliveries average the cost instead of replacing it. Every error message has a Filipino version, checked by a test.

New for the shop: selling by peso amount, sack prices, the Senior/PWD discount, wallet down payments, cancelling a wrong payment, expense or closing, removing a customer, a backup file and a setup form for the owner's own rice. Checkout shows three steps that turn into checks, larger text, a larger total and change, and level bars for stock, credit limits and sales. Motion stays under half a second and turns off with the reduced-motion setting.

## 7. Charts the owner can read

Reports gained six charts drawn in the app's own code, so they work offline without a chart library. Each starts with the finding as a plain sentence in English or Filipino. The money chart lists sales, rice cost, expenses and what is left as simple bars instead of a waterfall. The busy times heatmap uses three named levels, a number in every box and a tap to read one box in words. The sample shop now has about nine weeks of fictional sales, so every chart has data.

## 8. One shop on the phone and the computer

Devices that sign in with the same account now share sales, stock and credit. Each device keeps selling without internet and applies the same numbered changes in the same order. Offline sales always count, and Home asks the owner to check what does not add up. [The sync guide](sync.md) has the rules.

## 9. Installed apps with encryption (0.2.0 and 0.2.1)

Windows has a real installer and Android an app file. Both ask for a password, encrypt every record on the device, save an encrypted backup file each day and encrypt the shared shop before it goes online. A recovery code replaces a forgotten password. A full review for 0.2.1 fixed a lock-out after the clock was set back, sales that a power cut could lose, large files on Android and a recovery code that did not fit its box. See [installed app and security](security.md).

## 10. An empty app for a new shop (0.2.2)

The installed apps no longer contain sample records or demo buttons. Home leads a new shop to its setup, or to the sign-in for a shop on another device. The automated Windows and Android tests run a whole day in a new shop. Because the repository is public, GitHub builds its installer without the online address and key, and a build stops if it contains a secret key. The files in `downloads` are built the same way, and a check refuses keys in the repository. The browser demo keeps its samples for the pitch.

## What remains outside this demo

A test on a physical phone and printer, and a timed first-time cashier trial, remain pending. Before use with real customers, address separate employee accounts, privacy, official receipts, a signed installer and an outside security review. Additional branches require a different stock ownership model. The demo takes no real payments.
