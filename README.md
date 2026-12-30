# Bigasan POS

A Philippine rice-shop checkout demo for Windows, Android and the browser. Sell rice by kilo, gantang or sack, collect cash or extend credit, and record installments even when internet service drops. A phone and a computer can share one shop. Receipts are for demonstration only.

![Bigasan POS desktop dashboard](docs/screens/home-1366.png)

[Install the app](docs/install.md) · [Five-minute pitch](docs/demo.md) · [Screen gallery and tests](docs/verification.md) · [Sales and stock rules](docs/ledger.md) · [Cloud setup](docs/sync.md) · [Installed app and security](docs/security.md) · [Architecture and decisions](docs/architecture.md)

[Project history](docs/history.md) covers the first checkout through the latest release. The [checkout review](docs/checkout-stock-audit.md) and [follow-up audit](docs/counter-review.md) include before-and-after examples, fixes and regression tests.

## Two versions

|              | Installed app                         | Browser demo                         |
| ------------ | ------------------------------------- | ------------------------------------ |
| Runs on      | Windows and Android                   | Chrome or Edge                       |
| Starts with  | Nothing. The shop enters its own rice | Fictional sales, stock and customers |
| Records      | Encrypted, behind a password          | Readable in the browser              |
| Phone and PC | Share one encrypted shop              | Share one shop, not encrypted        |
| Good for     | Trying the app with your own products | A pitch with full charts and reports |

## Install the app

Download the [Windows installer](https://github.com/marvinmanasan/Bigasan-POS-System/raw/main/downloads/Bigasan-POS-Setup-0.2.2.exe) or the [Android app](https://github.com/marvinmanasan/Bigasan-POS-System/raw/main/downloads/Bigasan-POS-0.2.2.apk), then follow [install and use the app](docs/install.md). It needs no Node.js, Git or browser. [Installed app and security](docs/security.md) explains what the encryption protects, what it does not, and how to build the files.

## Run the browser demo on Windows

Use Node.js 24 and npm. Open PowerShell in the project folder.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview -- --port 4173 --strictPort
```

Or double-click `Start Bigasan POS.cmd` in the project folder. It installs and builds on the first start, starts the preview and opens it in the default browser. If the app is already running, it only opens the page. Close its window to stop the app. After pulling new code, close that window, then run `npm.cmd ci` and `npm.cmd run build` before starting again.

Open [the demo](http://localhost:4173) in Chrome or Edge. Leave the terminal open. Stop the preview with Ctrl+C. For source changes, use `npm.cmd run dev`. Use the built preview for offline tests. Development and preview use different ports and separate browser storage.

The first launch needs a connection to the app server. Wait for the page to load and refresh once before demonstrating offline use. Use the same browser, profile and URL each time. Do not use private browsing for a demo you want to keep.

On a fresh clone, the app saves locally. Cloud projects need every file in supabase/migrations, including 20261221030000_store_records.sql, so expenses, closings, customer details and store details survive incremental saves. Configure [.env.example](.env.example) as described in [cloud setup](docs/sync.md) before building to enable a real Supabase copy. Keep .env.local private. The configured development machine already has this file.

## Present the browser demo

- **Windows** — Open the built app in Chrome or Edge. Choose the browser's install option if available. Open the installed app once while connected.
- **Android** — Use a trusted HTTPS deployment of the built dist folder. In Chrome, open the site, choose Add to Home screen and Install if offered. A phone's localhost points to the phone. Plain HTTP over a LAN does not provide the secure context needed for this offline workflow.
- **Restore samples** — Open Settings, choose Restore Demo Data, read the warning and select Restore Data. This replaces the current fictional ledger and sends a newer copy when connected. Go Back leaves records intact.

No public site is included. Before losing access to the browser, save a private code under **Settings / Recovery Code**. Follow [backup recovery](docs/sync.md#prepare-recovery-before-a-device-is-lost) on a fresh profile. Unsynced changes cannot be recovered. Devices share stock only after they [sign in to one shop](docs/sync.md#use-the-phone-and-the-computer-together).

## Check the build

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run e2e
npm.cmd audit
```

For a real hosted test, configure the cloud build first and follow [verification](docs/verification.md). Routine browser tests build an isolated app on port 4196 without cloud settings. The hosted run uses port 4173 for cloud scenarios only.

## Counter guide

- **Sell Rice** has three steps: Choose Rice, How Much and Payment. Each step number turns into a check when it is complete. Quantity starts empty. Type a number, tap ¼, ½, 1, 2, 5 or 10 to set it, or choose Show Keypad. Choose **Peso** to sell by amount, such as ₱50 worth. On a laptop, keys 1 to 9 pick a rice, then type its quantity, and Enter completes a ready sale. After a sale, Sell Rice stays open for the next customer. The minus and plus beside Quantity adjust by one. Choose Add Another Rice for a mixed sale.
- **Cash** accepts typed or keypad amounts. Exact amount, ₱100, ₱200, ₱500 and ₱1,000 set the full payment. When a correction changes the total, choose Exact amount again or enter the actual cash. **Credit** records a balance. Open Credit to record an installment.
- **Stock** lets you find, add or edit varieties, accept deliveries and remove stock with a reason. Archive only after stock reaches zero. Open Archived to restore a variety. Activity keeps the recorded name of each movement.
- **GCash and Maya** record the e-wallet and an optional reference number. They count separately from drawer cash. **Add discount** takes pesos off the total and asks for the PIN when it is on. **Senior/PWD 5%** records the ID number and stops at ₱125, the weekly limit. The app does not track the discounts a customer already used elsewhere, so check the booklet. A credit sale can take a **down payment** in cash, GCash or Maya.
- **Sales History** opens on today's sales, like Home. Choose Yesterday, Last 7 Days, All Sales or your own dates. Sales are grouped by day with a total for each day. The boxes above the list show the amount per payment type. Tap one to see only those sales. Search finds a customer, rice, payment reference or receipt number. Export to Excel saves the listed sales as CSV. Tap a sale to print or share its receipt, open the customer's credit or cancel it. Cancelling requires confirmation and returns the rice. A new sale can be undone for 60 seconds from its receipt.
- **Receipts** show the store name, address and message. Print and Share work from the receipt. They are not official receipts.
- **Reports** show sales, profit on rice, expenses and what is left for today, 7 days, 30 days or this month. Close Today compares counted cash with the expected drawer. Six charts say their finding in one sentence: daily sales with the amount on every bar and a total against the period before, how customers paid, where the money went, best sellers by sales or profit, busy times and how long the stock lasts. Export to Excel downloads sales, payments, stock and expenses.
- **Stock** keeps a cost per kilo. A delivery with a total cost updates it to the average of the old and new stock. Paid from the drawer lowers the expected cash in Close Today. A variety can have its own price per sack. **Credit** stores phone, credit limit and payment terms, and marks overdue customers. A payment typed by mistake can be cancelled from the customer's Payment History. Expenses and closings can be cancelled in Reports. A fully paid customer can be removed from the list.
- **Settings** holds store details, the owner PIN and the English or Filipino choice. The PIN hides cost and profit, and guards cancelling, discounts, prices, removing stock, archiving, exports, settings and restoring samples. The owner view locks again after 5 minutes or with **Lock** in the header. It is a demo convenience, not account security.
- **Set Up My Shop** in Settings clears the samples and starts with the owner's own store name, rice and prices. **Restore Demo Data** brings the samples back. The installed app has no samples, and offers **Erase All Records** instead.
- **Backup File** in Settings saves every record to one file and loads it again on any device. The file leaves out the PIN. The installed app encrypts it, the browser demo does not.
- **First Screen** in Settings chooses whether this device opens on Home or Sell Rice.

## Current scope

The demo includes retail and wholesale pricing, mixed baskets, per-variety sack sizes, stock deliveries with supplier cost, low-stock and reorder warnings, cash, GCash, Maya and credit payments, discounts, the Senior/PWD discount, selling by peso amount, sack prices, printable receipts, backup files, a shop setup form, cancellation history, customer credit with limits, profit reports, expenses, day closings, CSV export, an owner PIN, Filipino labels, a shared shop for phone and computer, and encrypted apps for Windows and Android. It accepts no real payments and prints no official receipts. Keep real names and business data out of the browser demo. Before real use, plan a sign-in for each employee, official receipts, a signed installer and an outside security review.
