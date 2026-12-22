# Sales, stock, and credit data

The rules in [src/ledger.ts](../src/ledger.ts) update a copy of the saved shop data.
Save that copy as a single change so a receipt and its stock deduction stay together.

| Record         | Meaning                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| Rice           | Current stock, retail and wholesale prices per kilo, sack weight, and low-stock threshold     |
| Sale           | Time, permanent ID, original line details, total, and either cash tender or a credit customer |
| Payment        | A named customer's installment or full payment                                                |
| Stock movement | Opening stock, delivery, removal with reason, sale deduction or cancellation reversal         |

A variety can start empty. **Archive** hides a zero-stock variety from checkout while keeping its ID, receipts and activity. Choose **Archived** and **Restore** to reuse it. A cancelled sale automatically restores an archived variety if it returns rice. Stock removals need a reason and confirmation. They do not change sales, cash or customer balances.

Find rice searches the selected Stock view without changing saved records. Search Activity by the current or saved name. Renaming a variety preserves the names on new movements. For older records without a saved name, the app keeps the name known at the first rename after upgrading. It cannot reconstruct earlier unrecorded names.

Backup recovery checks the direction of every stock movement in addition to matching closing stock. Opening weights can be zero. Deliveries and cancellation returns must be positive. Sales and removals must be negative. Every removal needs a reason. A malformed backup is rejected before replacing the local shop.

A kilo weighs 1,000 grams. A gantang weighs 2,250 grams. A quarter gantang rounds to 563 grams. Each variety sets its own
sack weight. The ledger stores weight in whole grams and money in centavos.
Each line rounds once to the nearest centavo, with half centavos rounded up.
Receipts retain the original conversion and price even after settings change.

For two gantang of Dinorado at ₱60/kg, the sale weighs 4.5 kg and totals ₱270.
If the customer hands over ₱500, the receipt shows ₱230 change.
Sales totals include both cash and credit sales. Cash received uses the cash sale
total and posted debt payments, since the cashier returns any change.

Credit balances total active credit sales minus payments. Customer names are matched
without regard to case or repeated spaces. An installment adds a payment and leaves
stock unchanged. A cancelled sale keeps its receipt and adds a movement restoring
the original weight. New credit sales record the payment count, so changing the clock cannot hide later installments.
Older receipts retain a timestamp check. Reversals cannot leave a negative balance. Payments are tracked per customer, so
the demo blocks cancellation when it cannot safely identify how a later payment
should be reassigned.

Selling by peso amount keeps the exact pesos and rounds the weight to whole grams.
₱50 of rice at ₱60/kg weighs 833 g. A variety with a sack price uses it for sacks at
both retail and wholesale. Otherwise a sack costs its weight times the price per kilo.

The Senior/PWD discount is 5% of the sale, up to ₱125, and needs an ID number. That is
the weekly limit for basic goods in the DTI-DA-DOE joint order of 2024. The app cannot
see discounts used in other shops. Confirm the current rule before real use.

A delivery with a cost updates the cost per kilo to the weighted average of the old and
new stock. 100 kg at ₱50 plus 50 kg at ₱52 becomes ₱50.67. Old receipts keep the cost
they were sold with.

Expected cash is the starting cash plus cash received, minus expenses and minus
deliveries paid from the drawer. A cash sale cancelled on a later day is a refund on
that later day. A cancelled payment or expense was a typing mistake, so it leaves its
original day. Cancelling a payment adds a negative entry that points to it, because
uploaded payments are never edited.

A removed customer is hidden from the lists. Receipts keep the name. Using the name
again brings the customer back.

Restoring the demo creates five fictional varieties, twelve sample sales and about nine
weeks of generated sales, deliveries and expenses before today (`src/demoHistory.ts`).
The generated records are the same for the same date. Weekends are busier.
Three sales use today's date in Philippine time, with timestamps capped at
the reset time. Earlier records include Mang Tony's ₱450 installment.
Dinorado ends the history at 100 kg, Sinandomeng at 12 kg, and Aling Nena owes ₱0.
Mang Tony owes ₱900, and Ate Liza owes ₱520. The dates advance with each
reset while the current stock and balances stay the same.

The [ledger tests](../src/ledger.test.ts) cover conversion, price, change, stock,
receipt snapshots, installments, and cancellations. The UI and database tests
cover persistence, retry, and duplicate submission.

## Report charts

The charts use saved records only. `src/reportData.ts` holds the calculations.

- **Daily sales** draws at most seven bars, so longer ranges add up a few days per bar.
  The totals below it compare the chosen days with the days just before, or with the same
  dates last month. Today is not over, so the last earlier day counts up to the same time.
- **Where the money went** starts from sales with a known rice cost. Sales without a cost
  are left out and counted in a note.
- **Busy times** counts sales by weekday and three-hour block over the last two to four
  whole weeks, without today. More than two thirds of the busiest block is Busy, more
  than one third is Normal.
- **How long stock lasts** divides the stock by the average kilos sold per day over the
  last 28 days. Three days or less says Order now. Less than seven says Order soon.
- Busy times and stock wait for two weeks of sales. The PIN hides every profit figure.
