# FleetTrack BD — CSE Internship Architecture Notes

## System goal

A dealership registers and sells vehicles, then retains after-sales contact through service bookings, renewal alerts, authorized location records and optional mobile roadside assistance.

## Architecture

```mermaid
flowchart TD
    A[React + TypeScript Web App] -->|REST HTTPS /api| B[Express API]
    A <-->|Authenticated Socket.IO events| B
    B -->|Parameterized SQL queries| C[(PostgreSQL)]
    B --> D[Validation & Role Rules]
    A --> E[Leaflet / OSM map tiles]
```

## Main entity relationships

```mermaid
erDiagram
    USERS ||--o{ VEHICLES : owns
    USERS ||--o{ SERVICE_BOOKINGS : requests
    USERS ||--o{ ROADSIDE_REQUESTS : submits
    USERS ||--o{ NOTIFICATIONS : receives
    VEHICLES ||--o| SALES : sold_by
    VEHICLES ||--o{ SERVICE_BOOKINGS : books
    VEHICLES ||--o{ SERVICE_RECORDS : serviced
    VEHICLES ||--o{ DOCUMENTS : documents
    VEHICLES ||--o{ ROADSIDE_REQUESTS : requires_help
    SERVICE_CENTERS ||--o{ TECHNICIANS : employs
    SERVICE_CENTERS ||--o{ SERVICE_BOOKINGS : receives
    TECHNICIANS ||--o{ ROADSIDE_REQUESTS : assigned
    ROADSIDE_REQUESTS ||--o{ ROADSIDE_STATUS_HISTORY : tracks
```

## Database transaction example

A sale updates vehicle ownership and inserts an invoice in **one SQL transaction**; both succeed or both roll back. A roadside assignment locks the request and technician rows and enforces a partial unique index on active technician assignments. This prevents one mobile team being reserved for two requests.

## Authorization model

- Dealer: vehicle/customer registration, sale, booking status, technician assignment, service & document records.
- Customer: view **only their own** vehicles and records; book service; submit roadside requests; give/revoke GPS consent.
- Token is signed JWT in an HTTP-only cookie; server verifies it on every protected route and Socket.IO handshake.
- HTTP-only cookies mean client JavaScript cannot read the session token. `SameSite=Lax` and CORS are configured; production still needs a complete CSRF strategy.

## Maintenance reminders

No global 5,000 km rule. Each vehicle has nullable service interval settings. A dealer must configure an appropriate interval from verified documentation. `next_service_date` or `next_service_mileage` can trigger reminders. Notifications use stable `event_key` values and a PostgreSQL uniqueness constraint to avoid duplicates.

## Scope choices

This internship implementation deliberately excludes payment gateways, AI-driven diagnoses, GPS hardware tracking and public deployment automation. The included features can be demonstrated using seeded users and a local database.
