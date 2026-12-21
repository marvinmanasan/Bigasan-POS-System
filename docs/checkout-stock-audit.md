# Checkout and stock review

The goal was faster sales with the existing checkout, plus safe management of rice varieties offline. The design uses one optional keypad shared by two fields. Quantity shortcuts add to the amount entered. Cash presets replace the amount received, so pressing ₱500 twice still means ₱500.

## Findings by impact

The first four items include the observed failures during development. Run `npm.cmd run e2e -- checkout-audit.spec.ts` against the production preview to repeat the checks.

1. **Stale charge after invalid input, fixed.** With quantity 2 and ₱500 tendered, entering `2,5` left Complete Sale enabled. The field now retains the invalid text and blocks submission. See [test](../e2e/checkout-audit.spec.ts#L8).
2. **Cash keys moved mid-entry, fixed.** Entering 5 against ₱150 moved the key down 42 px. More needed now shares the Change row. The [test](../e2e/checkout-audit.spec.ts#L43) checks the key position, ₱145 shortage and ₱350 change after entering 500.
3. **Keypad below the phone viewport, fixed.** Clear was outside the 390 × 844 screen after opening. The [test](../e2e/checkout-audit.spec.ts#L28) checks that the whole pad fits above the payment bar.
4. **Leading decimal lost the shortcut, fixed.** A lone decimal point followed by +5 returned an empty value. The [test](../e2e/checkout-audit.spec.ts#L20) now expects 5.
5. **Accidental inventory loss, guarded.** [Stock actions](../src/ledger.ts#L304) reject excess removals, blank reasons and archiving with stock remaining. [Browser coverage](../e2e/stock.spec.ts) includes backing out before confirmation.
6. **Hidden returned stock, guarded.** Cancelling a sale for an archived variety restores the stock and reactivates the variety. See [credit cancellation test](../src/inventory.test.ts#L75).
7. **Backup compatibility, checked.** The [inventory test](../src/inventory.test.ts#L15) accepts the new records and rejects a missing removal reason. The live browser test reads back the archived variety and the −4,500 g adjustment after reconnecting.
8. **Ambiguous phone controls, fixed.** A lone pencil icon now reads Edit. [Stock on mobile](screens/stock-390.png) keeps all three actions together.
9. **Uneven form rows, fixed.** Shorter unit labels and aligned fields keep both price inputs level. See [new variety](screens/new-rice-390.png).
10. **History naming limitation, resolved in follow-up.** Activity originally used the current variety name. [The follow-up audit](counter-review.md) describes the saved movement names and compatibility fallback.

## Scope of proof

[Desktop keypad](screens/keypad-1366.png) · [Mobile keypad](screens/keypad-390.png) · [Desktop stock](screens/stock-1366.png) · [Mobile removal](screens/remove-stock-390.png)

The production build ran in Chromium with simulated network loss and real Supabase saves. The keypad preference belongs to the browser. The earlier Android emulator trial predates these controls. Test a physical Android phone and time a first-time cashier before making speed claims.
