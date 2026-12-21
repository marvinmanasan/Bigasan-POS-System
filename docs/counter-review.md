# Checkout and stock follow-up audit

## What the cashier needs

The five-minute pitch depends on a two-gantang sale deducting 4.5 kg, accurate cash change, separate credit payments, offline receipts and recovery without duplicate sales. [Shop tests](../e2e/shop.spec.ts) cover this sequence. [Keypad tests](../e2e/checkout-audit.spec.ts) check typing, additive shortcuts, decimal entry, switching fields, visibility and the saved keypad preference. [Stock tests](../e2e/stock.spec.ts) follow a variety from creation to delivery, removal, sale, archive and restoration. [Inventory tests](../src/inventory.test.ts) cover cancellation and backup validation.

## Ranked findings

The first three failed repeatedly on the previous build, including a fresh browser retry. Each passed on two separate runs after the fixes. The same Chromium views at http://localhost:4173/ were compared before and after. Run `npm.cmd run e2e -- counter.spec.ts` against the current build to reproduce the corrected paths.

1. **Missing item in mixed sales. Fixed.** At 390 × 844, enter two kilos, choose Add Another Rice, choose Exact amount, then tap +5 before selecting the next rice. Previously the cashier could complete a ₱120 sale that ignored the five units. Both totals now show a dash and payment waits for a variety. Selecting Sinandomeng brings the total to ₱395. [Before](screens/audit-before-second.png) · [After](screens/audit-after-second.png) · [Test](../e2e/counter.spec.ts#L8)
2. **Wrong change after correcting a quantity. Fixed.** At 1366 × 768, choose Exact amount on two kilos of Dinorado, then subtract one. The old ₱120 remained and showed ₱60 change. Checkout now requires the cashier to confirm the new ₱60 total. Cash entered manually still represents the money handed over. [Before](screens/audit-before-exact.png) · [After](screens/audit-after-exact.png) · [Test](../e2e/counter.spec.ts#L31)
3. **Unintended 100 kg adjustment. Fixed.** At 390 × 844, enter 1.25, then replace it with `1e2`. The browser interpreted that as 100. Both stock forms now reject scientific notation and explain decimal entry. [Before](screens/audit-before-add-stock.png) · [Add after](screens/audit-after-add-stock.png) · [Remove after](screens/audit-after-remove-stock.png) · [Test](../e2e/counter.spec.ts#L57)

## Remaining seven findings resolved

4. **Cloud sign-in limits.** Fresh profiles previously hit HTTP 429. [Store tests](../src/store.test.ts) now check the retry pause, reload protection and continued local sales. [Playwright configuration](../playwright.config.ts) keeps routine checks off Supabase. A provider limit can still delay a new sign-in.
5. **Backup validation.** [Inventory tests](../src/inventory.test.ts) reject invalid movement directions even when the stock sum matches. Opening weights may be zero. Sales and removals deduct stock. Returns and deliveries add stock.
6. **Disabled first variety.** [Keyboard tests](../e2e/caret.spec.ts) sell out Dinorado and confirm Add Another Rice focuses Sinandomeng. The heading is the fallback if no variety is available.
7. **Archived duplicate names.** The [stock test](../e2e/stock.spec.ts) attempts to add an archived variety again. The warning explains where to restore it.
8. **Keypad editing.** [Selection tests](../e2e/caret.spec.ts) cover replacing digits, deleting selections and using Backspace at the cursor in both fields.
9. **Activity after a rename.** New movements keep their own names. A [compatibility test](../src/inventory.test.ts) verifies that the first rename preserves the last known name for older records. Earlier names never stored cannot be reconstructed.
10. **Long stock lists.** [Find rice](../e2e/find-rice.spec.ts) checks search, no results, clearing, tab changes and activity under old and new names. [Mobile](screens/find-rice-390.png) and [desktop](screens/find-rice-1366.png) show the same query.

## Touch replay

Two runs on a separate local build at http://localhost:4197/ used Chromium touch input at 360 × 800, 390 × 844, 1024 × 768, 1366 × 768 and 1920 × 1080. Pick Dinorado and Gantang, show the keypad, tap 2 and Done, then enter 500 on the cash keypad. The receipt showed ₱270 and ₱230 change. Stock showed 95.5 kg in every run. No horizontal overflow occurred during these four views. Cloud settings were deliberately absent from this local build. The main preview remained configured.

[View the mobile and desktop sequence](screens/audit-touch.png)

## Limits

Browser screenshots cover desktop and phone-sized Chromium. They do not establish Android keyboard behavior, hardware performance or cashier speed. The live tests use fictional data, separate browser profiles and simulated connection loss. No production readiness claim is implied.
