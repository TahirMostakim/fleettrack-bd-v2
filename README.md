# FleetTrack BD — Dealership Management & After-Sales Platform

A new, original full-stack CSE internship project. This is **not** a Figma Make export. It is a conventional, explainable React + Express + PostgreSQL application with real database-backed workflows.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, custom CSS |
| Backend | Node.js, Express 5, TypeScript, Zod validation |
| Database | PostgreSQL 16, SQL migrations and constraints |
| Authentication | bcrypt password hashing, short-lived JWT in HTTP-only cookie, role authorization |
| Live UI updates | Socket.IO, authenticated user/dealer rooms |
| Maps | OpenStreetMap raster tiles, custom browser map renderer |

> **Node:** use Node.js 22.12+ or Node.js 24 LTS. We deliberately chose Vite **6** instead of Vite 8 to avoid the Rolldown native binding issue experienced in the earlier project.

## December 2026 UI / Maps / language refinements

- **Vehicle cards:** Car, Motorcycle, CNG, Truck and Bus category cards now use content-driven height so the count and bottom navigation button remain visible on smaller screens.
- **Maps that degrade gracefully:** The interactive raster map remains available, but if map tiles fail (including some Codespaces environments), the **saved location directory still works**. Workshops and customer-shared roadside pins link to **Google Maps / Directions** without needing an embedded Google API key.
- **Owner device location (opt-in):** Owners can explicitly ask the browser for their present location; that local view does **not** grant the dealer continuous vehicle tracking. Roadside request coordinates are sent only when a user explicitly submits the request; the separate phone check-in workflow also requires explicit consent.
- The interface is English-only and uses a light theme. Choose Dealer or Customer on the sign-in screen. Use Sign out in the sidebar to end a session.
- **Audit:** See [Requirements & UX audit](docs/REQUIREMENTS_UX_AUDIT_2026-12-09.md) for the verified code features, incomplete integrations and remaining user/device testing.

These changes preserve the existing dashboard/sidebar look and the PostgreSQL-backed dealer/customer business logic. They are **not** the discarded 3D showroom redesign.

## Expanded inventory, service mileage and startup checks
- The sample seeder tops up all five vehicle categories to at least five sold and five in stock (50 vehicles on a fresh database). Existing extra records are not deleted; the 18 existing training GPS routes are unchanged.
- Fictional dealership, customer and team names replace generic demo names; contact placeholders use non-dialable 01X numbers. Sample credentials, prices and simulated locations must not be mistaken for real business data.
- Booking requests now require customer-reported mileage, saved separately from actual intake mileage. A booking cannot reduce the recorded odometer; the dealer verifies the reading on arrival.
- The parts catalog now has 65 sample listings across 15 categories, including engine oil viscosity/pack-size variants, drivetrain fluids, cooling, AC, steering, fuel, batteries and accessories. Always verify actual manufacturer fitment.
- The cursor effect is a bounded smoke-particle canvas, disabled for reduced motion and touch. Decorative sparkle icons are replaced with operational icons.
- The local launcher checks API compilation, initializes and seeds PostgreSQL, then waits for database-backed /api/health before starting Vite. A separate CI workflow tests database initialization, repeatable seeding, authentication, fleet counts, parts and booking mileage on a disposable PostgreSQL instance.
- Existing Codespace data is preserved. Stop the old processes, pull main and run npm run demo. If readiness fails, the terminal identifies the startup error; do not reset the database just to fix a connection issue.

## Roadside teams, messaging and spare parts
- The Dealer can call the customer from a roadside case using the callback number on the request or the customer's saved phone. After accepting the case, choose an available rescue team. The local roster starts with four teams each for Motorcycle, CNG, Car, Truck and Bus. Use **Roadside dispatch → Add response team** to add one and choose its supported categories.
- The default local Dealer display name is **FleetTrack Motors**. Click the profile in the Dealer header to save a company or dealership name.
- Demo seeding adds six sales to three fictional buyer accounts, producing eight sold and ten in-stock vehicles on a fresh demo database. The default customer retains two owned vehicles. Existing sales and real customer assignments are not overwritten by the additional sale seed.
- Messages: persistent customer/dealership chat, Socket.IO change events and reconnect polling. Dealer sees customer conversations; customers can access only their own conversation.
- Parts: 20 fictional sample listings, ten categories, original category illustrations, model/part-number fitment notes, stock and pricing management, delivery address and telephone, order and preorder handling. Generic category art is not an actual product photograph. All prices are illustrative.
- Available stock is reserved when an order is requested; preorders reserve stock when confirmed after restocking. Cancellation releases reservations. Dealers manually record confirmation, dispatch and delivery. Payment and courier integration are not included; actual fitment and delivery fees must be confirmed.
- Run npm run demo to apply schema changes and seed the extra records.

## Workshop management and tracking improvements
- Service bookings now serve as digital job cards. A dealer may check in a pre-booked vehicle or create a walk-in job for a vehicle already linked to a customer.
- Record actual intake mileage, customer concerns, workshop, assigned mechanic, progress, quality check and final charge. Confirmed → In Progress → Completed (finished), with cancellation available. A completed job creates service history once, updates maintenance reminders and releases the mechanic.
- Ten fictional Bangladeshi mechanics are seeded in addition to the existing demo roadside team. Their skills and supported vehicle categories are stored in PostgreSQL. Active workshop and roadside assignments share availability checks; database locks and unique indexes protect against double-booking.
- Customers can see their own job progress and assigned mechanic, not the full staffing roster. Dealer controls remain protected by API role checks.
- Simulation uses wider spacing, smaller overhead icons, automatic initial viewport fitting, a focus button, 1× or 4× playback, and repeating red rings for missing vehicles. Real phone check-ins may also show a missing alert; no missing vehicle position is fabricated.
- Research: https://support.tekmetric.com/hc/en-us/articles/360047413853-Repair-Order-Workflow-for-Technicians and https://www.intellinetsystem.com/blogs/how-a-digital-job-card-streamlines-dealer-service-operations . The MVP intentionally does not yet include parts inventory, customer estimate approval, mechanic logins or payment processing.
- Restart with npm run demo to apply additive migrations and seed the mechanics. No reset is required.

## Demo fleet, map and appearance
- Local demo seeding creates 18 identified vehicles across cars, motorcycles, CNG three-wheelers, trucks and buses. The default customer has the Corolla and a Honda CBR 150R. Other demo vehicles remain inventory for test-drive simulation; existing additional records are not reassigned.
- Dealer sees every demo vehicle; customer receives only owned vehicles from the API. Yellow moving icons are synthetic repeatable demo trajectories, not live GPS telemetry or road-following routes. Production hides demo route identifiers. Actual owner phone check-ins remain separate.
- The map uses ordinary HTTPS raster tiles and browser image rendering, so WebGL and the vector style provider are no longer required. Zoom, drag, category filter, marker details and pause are supported. If tiles fail, a clearly labeled coordinate grid and directory remain usable. Set VITE_MAP_TILE_URL for a suitable raster provider. Default OSM tiles are for modest interactive demo use; respect https://operations.osmfoundation.org/policies/tiles/ and use a suitable provider for larger deployment.
- Existing local databases can run `npm run db:init` to add the response roster and update the original fixture labels without resetting accounts or reloading inventory. Existing teams and assignments stay linked.
- Run npm run demo to apply the additive database migration and seed the fleet. For an already-running database, run npm run db:init and npm run db:seed before restarting.

## Dealer / customer workspace isolation
- The sign-in request includes the selected role. The API checks the actual database role before issuing a session cookie. The frontend verifies the cookie with /api/me before opening a workspace.
- Each authenticated account mounts a fresh workspace. Customer dashboard shows owned vehicles, appointments, documents and help; dealer-only pages and forms are unavailable to customers. Each authenticated API request checks the current database role and expected account.
- Old session cookies are intentionally invalidated once by this update. Login again using the appropriate account. One browser profile shares cookies between tabs; use a separate browser profile or private window to test both roles simultaneously.
- Existing accounts retain their roles. If a demo account has an incorrect role, inspect the database before changing it; no existing accounts are automatically promoted.

## Research implementation: owner check-ins and automated reminders

- Owners can enable permission in My vehicles, explicitly share their current phone location, and remove it or revoke permission. The latest check-in replaces the old one, expires after 24 hours, and appears on the map and in Google Maps. It is a phone location, not a verified vehicle location or live tracker. Dealers cannot initiate check-ins.
- The API checks ownership and consent inside a transaction. Revocation immediately removes the stored location; expired records are hidden and cleaned up by the server.
- The API generates deduplicated service, cleaning and document notifications at startup and every 15 minutes while the server is running, using Bangladesh calendar dates. Offline hosting still requires an always-on process or external scheduler.
- Cookie-authenticated mutation requests require JSON and reject cross-site browser requests; a full production security review is still required.
- Existing databases must run `npm run db:init` (the demo launcher runs it automatically). The schema update is additive.
- Build and integration verification: run `npm run build` and `npm test`; test consent with two customers and a dealer, permission denial, revocation and expiry on HTTPS.

## GitHub Codespaces — open the working login in one command

Use this when you are viewing the project through **GitHub Codespaces**, especially if clicking Sign In showed `Request failed (500)`.

1. Open the repository Codespace. Close any currently running frontend-only Terminal process with **Ctrl+C**.
2. In the repository root Terminal, run:

```bash
git pull origin main
npm run demo
```

3. Wait for the message `Database ready` and for Vite to show **port 5173**.
4. In **Ports**, click **Open in Browser** for port **5173**.

The demo launcher creates `api/.env` with a random JWT signing secret when needed, starts **PostgreSQL** using Docker Compose, runs the SQL schema initializer and dealer/customer account seeder, then starts **both** the backend and React frontend. The demo accounts are `admin@gmail.com` / `1234` and `customer@gmail.com` / `1234` (development only).

**Important:** `npm run dev -w web` starts only the frontend: login cannot work without the backend and PostgreSQL. If the launcher reports that Docker is unavailable, use a Codespace with Docker support or configure a running PostgreSQL database rather than trying to log in to a frontend-only preview. The launcher will not silently fake a database or authentication.

## Local setup on macOS

**Requirements:** Node.js 24 LTS recommended, Docker Desktop running (or an existing PostgreSQL installation).

```bash
# 1. Start local PostgreSQL (Docker Desktop)
docker compose up -d

# 2. Create local environment configuration
cp api/.env.example api/.env
# IMPORTANT: edit api/.env and set JWT_SECRET to a long random string.

# 3. Install the frontend and API dependencies
npm install

# 4. Initialize tables and seed local demo accounts
npm run db:init
npm run db:seed

# 5. Run both servers
npm run dev
```

Open **http://localhost:5173**. API health: **http://localhost:4000/api/health**.

Demo credentials (local use only, from `api/.env`):

- Dealer: `admin@gmail.com` / `1234`
- Customer: `customer@gmail.com` / `1234`

These credentials are deliberately weak and **must never be used on a public deployment**. The demo seed command is disabled in production. For an already seeded local database, rerun `npm run db:seed` after updating the repository; this preserves the existing demo user IDs and resets only the local demo accounts. The local demo seeder updates the known demo accounts (including their passwords) when rerun; do not use the demo seeder in production.

### If Docker isn't installed

Use a local PostgreSQL installation, or a managed PostgreSQL instance. Put its connection string in `api/.env` as `DATABASE_URL`. Run `npm run db:init` and `npm run db:seed` as above.

### If your old project had the Rolldown error

This is a separate project. **Do not copy `node_modules`, `package-lock.json`, or `vite.config.ts` from the old Figma repo.** In this folder use `npm install` and `npm run dev`.

## Workflows implemented

1. **Dealer:** signs in, creates an owner account, registers a vehicle, records a sale, and assigns ownership.
2. **Customer:** sees only their own vehicles, docs, service history, bookings and roadside cases.
3. **Service booking:** customer requests → dealer confirms date → starts service → completes with final charge → service history added **once**.
4. **Maintenance:** configurable manufacturer/dealer-verified intervals. No invented defaults. Date and odometer reminders are generated and deduplicated.
5. **Roadside:** owner submits a location/address and problem → dealer accepts → assigns compatible available technician → confirms ETA → on the way → arrived → completed. Unique PostgreSQL index prevents simultaneous double assignment.
6. **Notifications:** stored in PostgreSQL; authenticated Socket.IO events trigger view refresh for customer and dealer.
7. **Documents:** dealer enters expiry records; reminders are generated from actual dates; no fake government verification.
8. **Maps and recovery reporting:** dealer-owned service-center map, customer-shared roadside locations and time-limited owner phone check-ins; vehicle owners/dealers can flag a vehicle as missing. **Not live vehicle tracking or an automatic police report.**

## Boundaries and honest limitations

- Actual stolen-car tracking needs a physical GPS device, cellular connection, tracker provider API, and owner permission. This version does **not** invent coordinates or show fake live movement.
- Emergency requests and statuses are handled digitally. Submitting one does not dispatch a physical team automatically.
- SMS/WhatsApp/email, payments, government verification, push notifications and a general-purpose AI assistant are **not** connected.
- This is an **internship MVP**, not an audited production service. Before commercial deployment, add HTTPS, CSRF protections and deployment hardening, password resets, durable scheduling for server downtime, structured audit logs, production monitoring and backups.
- Local Docker credentials in `docker-compose.yml` are **development-only**, not for production.

## Code organization

```
fleettrack-bd-rebuild/
  web/src/App.tsx        React application and forms
  web/src/MapPanel.tsx   MapLibre maps with OpenFreeMap
  web/src/api.ts         HTTP client
  api/src/server.ts      REST routes, authorization, real-time events
  api/src/rules.ts       State transitions, scheduling calculation
  api/src/rules.test.ts  Focused rule tests
  api/src/seed.ts        Sample dealer, customer, vehicle, workshop
  db/schema.sql          PostgreSQL schema, relations and constraints
  docs/architecture.md   ERD and viva explanation
```

## Quality checks

```bash
npm run build
npm test
```

These commands validate TypeScript and pure business rules. API integration tests additionally require a running PostgreSQL database.

## Creating a new GitHub repository

From your GitHub account, create a **private empty repository** named `fleettrack-bd-v2`. Then, from this extracted project folder:

```bash
git init
git add .
git commit -m "Initial FleetTrack BD original full-stack implementation"
git branch -M main
git remote add origin https://github.com/TahirMostakim/fleettrack-bd-v2.git
git push -u origin main
```

Do **not** commit `.env`, production passwords, database dump or `node_modules`. `.gitignore` excludes these.

## Demonstration sequence for your teacher

Dealer login → create a customer → register an in-stock vehicle → record sale → customer login → book servicing → dealer confirms/completes → service history appears → customer requests roadside support → dealer assigns technician → updates status → owner sees updates.

Be able to explain the normalized tables, foreign keys, request validation, role authorization, transactions, unique constraints, state transition rules and Socket.IO event broadcasting. The design is intentionally conventional and transparent rather than a generated-looking animated showcase.
