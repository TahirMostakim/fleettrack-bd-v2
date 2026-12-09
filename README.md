# FleetTrack BD — Dealership Management & After-Sales Platform

A new, original full-stack CSE internship project. This is **not** a Figma Make export. It is a conventional, explainable React + Express + PostgreSQL application with real database-backed workflows.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, custom CSS |
| 3D Showroom | Three.js with five interactive procedural vehicle models; 360° orbit, color preview and fullscreen |
| Backend | Node.js, Express 5, TypeScript, Zod validation |
| Database | PostgreSQL 16, SQL migrations and constraints |
| Authentication | bcrypt password hashing, short-lived JWT in HTTP-only cookie, role authorization |
| Live UI updates | Socket.IO, authenticated user/dealer rooms |
| Maps | MapLibre GL JS and OpenFreeMap (OpenStreetMap-based vector tiles) |

> **Node:** use Node.js 22.12+ or Node.js 24 LTS. We deliberately chose Vite **6** instead of Vite 8 to avoid the Rolldown native binding issue experienced in the earlier project.

## Premium 3D Showroom (2026 update)

The authenticated Dealer and Customer workspaces now use a **dark configurator-inspired layout**, rather than the old fixed desktop sidebar. It includes an original floating black top navigation, a large interactive vehicle scene, contextual side controls, paint swatches, role-aware business insights, a bottom action dock, five 3D category concepts (Car, Motorcycle, CNG, Truck, Bus) and new page-level workflow design.

The 3D meshes are **original, stylized Three.js geometry**, not scanned Toyota models or photoreal manufacturer-approved assets. They are intentionally separate from actual saved car models and registration data. Swatch selection does not change stored vehicle data. See **[Premium 3D Master Blueprint](docs/PREMIUM_3D_BLUEPRINT.md)** for reference mapping, page architecture, asset checklist, real-vs-demo disclosures and licensing requirements for optional high-detail GLB models.

A WebGL-capable browser is recommended for the 3D preview. Other business features and data are still available if 3D rendering is unavailable; animations are reduced when the operating system requests reduced motion.

## GitHub Codespaces — open the working login in one command

Use this when you are viewing the project through **GitHub Codespaces**, especially if clicking Sign In showed `Request failed (500)`.

1. Open the repository Codespace. Close any currently running frontend-only Terminal process with **Ctrl+C**.
2. In the repository root Terminal, run:

```bash
git pull origin main
npm install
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
8. **Maps and recovery reporting:** dealer-owned service-center map and customer-shared roadside locations; vehicle owners/dealers can flag a vehicle as missing. **Not live vehicle tracking or an automatic police report.**

## Boundaries and honest limitations

- Actual stolen-car tracking needs a physical GPS device, cellular connection, tracker provider API, and owner permission. This version does **not** invent coordinates or show fake live movement.
- Emergency requests and statuses are handled digitally. Submitting one does not dispatch a physical team automatically.
- SMS/WhatsApp/email, payments, government verification, push notifications and a general-purpose AI assistant are **not** connected.
- This is an **internship MVP**, not an audited production service. Before commercial deployment, add HTTPS, CSRF protections and deployment hardening, password resets, background reminder scheduler, structured audit logs, production monitoring and backups.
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
