# Bigasan POS

A Philippine rice-shop checkout demo for one shop and one active browser. Sell rice by kilo, gantang or sack, collect cash or extend credit, and record installments even when internet service drops. All shop records are fictional. Receipts are for demonstration only.

![Bigasan POS desktop dashboard](docs/screens/home-1366.png)

[Five-minute pitch](docs/demo.md) · [Screen gallery and tests](docs/verification.md) · [Sales and stock rules](docs/ledger.md) · [Cloud setup](docs/sync.md) · [Architecture and decisions](docs/architecture.md)

## Run on Windows

Use Node.js 24 and npm. Open PowerShell in the project folder.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview -- --port 4173 --strictPort
```

Open [the demo](http://localhost:4173) in Chrome or Edge. Leave the terminal open. Stop the preview with Ctrl+C. For source changes, use `npm.cmd run dev`. Use the built preview for offline tests. Development and preview use different ports and separate browser storage.

The first launch needs a connection to the app server. Wait for the page to load and refresh once before demonstrating offline use. Use the same browser, profile and URL each time. Do not use private browsing for a demo you want to keep.

On a fresh clone, the app saves locally. Configure [.env.example](.env.example) as described in [cloud setup](docs/sync.md) before building to enable a real Supabase copy. Keep .env.local private. The configured development machine already has this file.

## Install and present

- **Windows** — Open the built app in Chrome or Edge. Choose the browser's install option if available. Open the installed app once while connected.
- **Android** — Use a trusted HTTPS deployment of the built dist folder. In Chrome, open the site, choose Add to Home screen and Install if offered. A phone's localhost points to the phone. Plain HTTP over a LAN does not provide the secure context needed for this offline workflow.
- **Restore samples** — Open Settings, choose Restore Demo Data, read the warning and select Restore Data. This replaces the current fictional ledger and sends a newer copy when connected. Go Back leaves records intact.

No public site or native APK is included. Before losing access to the browser, save a private code under **Settings / Recovery Code**. Follow [backup recovery](docs/sync.md#prepare-recovery-before-a-device-is-lost) on a fresh profile. Unsynced changes cannot be recovered. Devices do not share stock.

## Check the build

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run e2e
npm.cmd audit
```

For a real hosted test, configure the cloud build first and follow [verification](docs/verification.md). The browser suite uses new profiles and fictional data. Each online profile may create a separate anonymous Supabase user.

## Current scope

The demo includes retail and wholesale pricing, mixed baskets, per-variety sack sizes, stock deliveries, low-stock warnings, digital receipts, cancellation history and customer credit. It accepts no real payments. Keep real names and business data out. Before real use, plan accountable sign-in, recovery, secure operations, appropriate receipts and multi-device stock controls.
