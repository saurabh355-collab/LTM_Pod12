# PickGuard — Warehouse Pick Validation Demo

## Executive summary

PickGuard is a single-station browser demo for preventing the wrong product variant from being packed. It compares a scanned item's exact SKU and inventory-backed variant key with the order requirement. A failed or unknown scan blocks packing and release, and tells the operator what to return and what to pick instead.

The seeded walkthrough starts with a deliberate error: order **ORD-80421** requires the **128 GB NovaDrive Portable SSD** (SKU `SSD-NVME-128-BLK`) from bin `A-03-14`, but the picked item is the similar-looking **64 GB** version (SKU `SSD-NVME-64-BLK`) from bin `A-03-12`. The screen shows the mismatch, corrective action, and a locked release control immediately on load.

## What is included

- One synthetic station, **ST-04 · North aisle**, with a four-order picking queue.
- Customer, order number, priority, order line, product name, variant, required SKU, and source bin.
- Barcode-style scan simulation: type or scan into the browser input (keyboard-wedge scanners enter text); press Enter or select **Validate pick**.
- A deliberately incorrect 64 GB SSD scan against a 128 GB order to demonstrate the blocker.
- Exact-SKU comparison plus inventory lookup and exact `variantKey` comparison. Product-name similarity never grants a pass.
- Comparison results for required/picked SKU, variant, and the scanned item's inventory bin.
- Contextual correction guidance, blocked/ready/released statuses, and order release eligibility.
- Server-side release enforcement; a release API call is rejected unless a valid exact SKU and variant scan has passed.
- **Scan correct SKU** and wrong-SKU demo shortcuts to make the walkthrough quick.
- A reset control that returns all synthetic orders to the initial mismatch scenario.
- A basic in-app support bot with questions that change based on the selected order and its scan/release state.
- Responsive Material UI design for desktop, tablet, and small browser screens.
- JSON Server REST API backed by a local JSON file; no separate database service is required.

## Demo walkthrough for a team presentation

1. Start the app and open `http://localhost:5173` in a browser.
2. Show order **ORD-80421**. Point out that the order requires `SSD-NVME-128-BLK`, 128 GB, bin `A-03-14`.
3. Show the already-recorded scan `SSD-NVME-64-BLK`, 64 GB, bin `A-03-12`. The names are intentionally similar; the SKU and variant differ.
4. Highlight the red mismatch banner, the return-to-bin and re-pick instructions, **BLOCKED** packing state, and disabled **Validate & release** action.
5. To simulate another scanner event, focus the scan field, type `SSD-NVME-64-BLK`, and press Enter. The mismatch remains blocked. An unknown SKU also blocks the order and gets a separate unknown-item instruction.
6. Select **Scan correct SKU** or type `SSD-NVME-128-BLK`. The exact SKU and 128 GB variant pass; the order becomes eligible for release.
7. Select **Validate & release**. The order moves to Released and the shift progress/queue update.
8. Use **Reset demo** in the sidebar to restore the initial seeded mismatch for the next presentation.

The other queue orders demonstrate scan-pending records: a 350 ml mug, an 87-key keyboard, and a fictional **NovaPhone One smartphone**. The phone has a similarly named 64 GB variant alongside its required 128 GB variant in inventory.

## Validation and release logic

For an order line to pass, both conditions must be true:

1. The scanned SKU equals the required order SKU (case-insensitive comparison after trimming whitespace).
2. The scanned SKU resolves to a synthetic inventory record whose `variantKey` equals the order line's expected `variantKey`.

SKU is the primary exact identity check; the variant-key check is a second consistency guard. Product name is display-only and is not part of the pass decision. If the SKU is unknown, the result is `UNKNOWN_SKU`; if it exists but is not the expected SKU/variant, the result is `MISMATCH`. Both set packing to `BLOCKED` and `releaseEligible` to false.

The user interface disables release unless eligible, and the API independently checks eligibility, validation state, and scanned SKU before changing an order to `RELEASED`. The server-side gate is authoritative; changing the browser UI alone cannot release a blocked order.

## Basic support bot

The floating **PickGuard support** button opens a contextual help panel. Its suggested questions change with the current order state: awaiting scan, blocked, validated, or released. Answers are generated from the selected order, required SKU/variant/bin, scanned inventory item, and validation status. The operator can also type a basic question. For example, on a blocked order it can explain why packing is blocked and repeat the corrective action; on a passed order it can explain release eligibility and the next step. This is a deterministic, rule-based demo helper, not a connected AI model, external service, or human support channel. It uses synthetic data already loaded in the browser.

## Technology and architecture

- **Client:** React 18, Vite, Material UI, MUI icons, Emotion, responsive CSS.
- **Server:** Node.js and JSON Server (Express-based) for REST routes and file-backed persistence.
- **Data store:** JSON Server persists orders, inventory, and station data in `server/db.json`. Its REST routes provide basic read/create/update/delete operations; the custom scan, release, and reset routes build on the same JSON datastore.
- **Local development routing:** Vite proxies `/api` requests to JSON Server on port 4000.
- **Browser access:** the supervisor uses a normal browser at the Vite URL; no browser extension, native scanner driver, or client-side install is needed. A conventional barcode scanner that types into a focused field is supported. No physical scanner is required for the demo.

### Main files

- `src/App.jsx` — station interface, order selection, scan/release actions, and contextual support bot.
- `src/styles.css` — responsive visual design and component styling.
- `src/main.jsx` — React entry point and Material UI theme.
- `server/data.js` — canonical synthetic seed records for orders, inventory, and station.
- `server/db.json` — JSON Server's persistent local datastore, initialized with the demo mismatch.
- `server/index.js` — JSON Server CRUD routes, scan validation, corrective actions, release enforcement, and reset.
- `vite.config.js` — browser development server and API proxy.

## API summary

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | API health and station identity |
| `GET` | `/api/station/overview` | Orders, selected order, inventory, station, and dashboard counters |
| `POST` | `/api/orders/:id/scan` | Validate a scanned SKU and update pick/packing state |
| `POST` | `/api/orders/:id/release` | Release an eligible, exact-match order |
| `POST` | `/api/demo/reset` | Restore the seeded synthetic records |

JSON Server exposes basic CRUD operations for `/api/orders` and `/api/inventory` (for example, `GET /api/orders`, `POST /api/orders`, and `PATCH /api/orders/ORD-80421`). Station metadata is readable at `/api/station`. These operations read and write `server/db.json`; scan and release business rules remain in the custom API handlers.

## Run locally

Prerequisite: Node.js 18+ and npm. No MongoDB or other database service is required.

1. In the project folder, install dependencies once with `npm install`.
2. Start JSON Server and the Vite browser server with `npm run dev`.
3. Open `http://localhost:5173` in a browser.

Order, inventory, and station changes are written to `server/db.json`. Use **Reset demo** to restore the initial synthetic records. Do not put real customer or warehouse data into this demo.

For a production-style frontend build, run `npm run build`. The API is a local demo API; serving the built static files in a production deployment requires configuring a web server/reverse proxy to route `/api` to JSON Server.

## Scope and limitations

- All customers, orders, stock counts, locations, and scan records are fictional demo data.
- One station and one order line per order are modeled; no live WMS, ERP, carrier, label printer, or physical barcode SDK integration is present.
- The scanner interaction uses browser keyboard input. Real deployment would need authenticated users, roles, audit/event retention, inventory reservation and decrement rules, concurrent station handling, observability, and integration with the warehouse system of record.
- Inventory counts are shown as synthetic reference data; this demo does not reserve or adjust stock.
- Support answers are rule-based and cover common pick questions only; they are not free-form AI advice or a substitute for a supervisor.
- This is a workflow prototype, not a production safety or compliance system.

## Suggested explanation to the team lead

“PickGuard places an exact-identity gate between picking and packing. The operator scans what they actually picked; the API compares that scan to the order's required SKU and to the inventory record's variant key. Here, the 64 GB SSD is rejected for a 128 GB order even though the product name is nearly identical. The system shows the wrong scan and source bin, tells the operator where to return it and which SKU/bin to pick, and refuses release. A correct scan unlocks the release step. The prototype uses synthetic data persisted in a local JSON file through JSON Server, so there is no separate database service to set up.”