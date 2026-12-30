# Five-minute shop demonstration

This walkthrough uses the browser demo, because the installed app has no sample records. To show the installed app, follow [install and use the app](install.md) with a few fictional products.

Use the built app with the same browser profile throughout. Start with **Settings**, **Restore Demo Data**, then **Restore Data** only if you intend to replace the fictional records. Wait for **Online · All saved**. If the indicator says the cloud is unavailable, demonstrate local saving honestly and postpone the cloud proof.

| Time | Show the shop owner                                                                                                             | Expected result                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00 | Home                                                                                                                            | ₱695 sales today, ₱175 cash, 517 kg stock, ₱1,420 unpaid credit                                                                         |
| 0:30 | Sell Rice, Dinorado, Retail, Gantang, tap **2**. Enter ₱500 and choose Complete Sale.                                           | 4.5 kg at ₱60/kg, ₱270 total, ₱230 change                                                                                               |
| 1:30 | Close the receipt. Sell Rice stays open for the next customer. Open Stock.                                                      | Dinorado drops from 100 kg to 95.5 kg. Sinandomeng is low.                                                                              |
| 2:00 | Sell Rice, Dinorado, Kilo, quantity 10, Credit, Aling Nena, Complete Sale.                                                      | ₱600 on credit. Dinorado now weighs 85.5 kg.                                                                                            |
| 2:45 | Open Credit, Aling Nena. Enter 200 and choose Record Payment. Reopen her name.                                                  | ₱200 appears in Payment History. ₱400 remains. Stock stays at 85.5 kg.                                                                  |
| 3:30 | In Chrome DevTools, use Network and select Offline. Keep DevTools open. Sell 1 kilo of Dinorado for exact cash. Reload the tab. | The ₱60 sale remains. Dinorado shows 84.5 kg.                                                                                           |
| 4:30 | Return Network to No throttling. Wait for Online · All saved. Open History, All Sales, then Home.                               | Your three new receipts are first, above the samples. ₱1,625 sales today, ₱705 cash received, 501.5 kg remaining, ₱1,820 unpaid credit. |

On mobile, tap **Payment** to jump to the payment fields. The bottom action becomes **Complete Sale** when the payment is valid. On Windows, F12 opens DevTools in most Chrome installations. Network emulation applies to the inspected tab. The browser test also opens a second page with the entire browser context offline.

## Fill Demo Data

While the sample records are in use, **Sell Rice** and the forms show a dashed **Fill Demo Data** button. It fills the fields with fictional values and saves nothing, so you still tap the real button in front of the shop owner.

On Sell Rice, each tap shows the next of seven examples: cash with change, two kinds of rice, GCash, credit with a down payment, ₱50 worth, a wholesale sack and a senior discount. The name of the example appears beside the button. In **Close Today**, the first tap shows a ₱20 shortage and the second a balanced drawer. The demo owner PIN is 2468.

The button also works in Add Stock, Remove Stock, Add Rice Variety, Edit, Add Customer, Customer Details, Record Payment, Add Expense, Set Up My Shop, and the store details and PIN in Settings. It disappears after **Set Up My Shop**, so samples never mix with a real shop. **Restore Demo Data** brings it back.

In **Reports**, the button fills every chart with sample numbers. It only changes what this screen shows: the saved records stay as they are. **Show Saved Records**, or opening another screen, returns to them. It is also there for a new shop until it has two weeks of sales.

## Optional checkout and stock tour

Quantity starts empty. Type a value or tap **¼**, **½**, **1**, **2**, **5** or **10** to set it. Tapping twice does not add up. The minus and plus beside the field change it by one. On a laptop, number keys 1 to 9 pick a rice, then type its quantity, and Enter completes a ready sale. **Help** in the header opens a short guide in English or Filipino. Choose **Show Keypad**, then tap Quantity or Cash received. **Done** closes the pad for now. **Hide Keypad** turns it off in this browser. If a correction changes the total after choosing Exact amount, confirm the new amount before completing the sale. For cash, **Exact amount**, **₱100**, **₱200**, **₱500** and **₱1,000** set the full amount received.

After the timed pitch, open **Stock** and choose **Add Rice Variety**. Try Malagkit at ₱70 retail and ₱62 wholesale per kilo. Set a 10 kg sack and zero opening stock. Use **Add Stock** for one sack. Use **Remove Stock** for two gantang with the reason “Damaged sack”. Check the 5.5 kg remaining before confirming. Open **Activity** to see the adjustment. Only record an actual stock loss or correction here. Use Sell Rice for customer purchases.

To fix a digit, select it and tap its replacement. Backspace removes selected digits or the digit before the cursor. Add Another Rice moves keyboard focus to the first available variety. In Stock, type Malagkit in **Find rice** to find the adjustment under Activity. Switching tabs clears the search.

## Owner tour (four minutes)

1. **Home** shows today's profit under Sales Today and a seven-day sales chart. Sinandomeng shows "reorder 1 sack".
2. **Sell Rice**, two kilos of Dinorado, choose **GCash** and type a reference number. Choose **Add discount** and enter 20. The receipt shows ₱100, the reference and the store name. Choose **Print** to show the receipt layout.
3. **Sell Rice** on **Credit** for Aling Nena with a ₱50 down payment. The receipt shows the down payment and the amount added to credit. Choose **Undo Sale** within 60 seconds to show how a mistake is fixed.
4. **Credit** marks Mang Tony as overdue. Open him to show his phone, limit and payment history.
5. **Sell Rice**, choose **Peso** and tap **50**. The weight follows the amount, as when a customer asks for ₱50 worth.
6. **Reports** shows six charts, each with its finding in one sentence. Read them aloud: the best day of the week, how customers paid, what is left from every ₱100, which rice sells the most, the busiest day and time, and which rice runs out first. Tap a payment type or a time box to see its number. Two sample closings show a balanced day and a ₱20 shortage. Choose **Close Today**, enter the counted cash and show the difference.
7. **Sales History**, choose **Last 7 Days**. Each day has its own total. Tap **Credit** to see only the credit sales, then tap a sale to print it again, open the customer's credit or cancel it.
8. **Settings**, set PIN 2468, then open Home and Reports. Profit is hidden until the PIN is entered. Switch the language to **Filipino**.
9. When the owner wants to try it, choose **Set Up My Shop** in Settings and type their own rice and prices. Choose **Restore Demo Data** before the next demonstration.

## Short pitch

> Dito po makikita agad ang benta, perang natanggap, natitirang bigas at mga may balanse.
>
> Dalawang gantang ng Dinorado. Ayan, apat at kalahating kilo. Sa limang daan, dalawang daan at tatlumpu ang sukli. Bawas na rin sa stock.
>
> Kapag Credit, piliin lang ang pangalan. Kahit hulugan ang bayad, nakikita natin ang natitirang balanse. Hindi na mababawasan ulit ang bigas.
>
> Kahit walang internet, tuloy ang benta. Pagbalik ng internet, may kopya na rin online. Tingnan natin ang resibo. Isang beses lang pumasok ang benta.

## Other tasks

- **New delivery** — In Stock choose Add Stock beside the right variety. Pick a unit and quantity. Check the new weight before confirming.
- **Change a sack size or price** — Choose Edit in Stock. Review both per-kilo prices, sack weight and low-stock warning. Save Changes. Existing receipts keep their original values.
- **Correct a mistake** — Open History, select a receipt, choose Cancel Sale and confirm. Cancel a wrong payment in the customer's Payment History, and a wrong expense or closing in Reports. Correct a wrong delivery with Edit for the cost and Remove Stock for the weight. Record a replacement if needed. A later payment can block credit cancellation to protect the customer's balance.
- **Collect the rest** — In Credit choose the customer, Pay Full Balance and Record Payment. Check the dated payment history.
- **Trouble saving** — Keep the browser open. If an online upload fails, reconnect and use Settings, Try Again. If local saving fails, verify History before retrying. Never clear site data to fix a connection problem.
