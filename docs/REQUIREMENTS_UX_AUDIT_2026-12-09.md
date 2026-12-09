# FleetTrack BD — Requirements & UX Audit

**Date:** 9 December 2026. **Evidence:** Screenshot supplied by the user, source in FleetTrack BD v2 GitHub, readable text from the connected website tab, GitHub Actions build/unit tests. Browser connector supports read-only tab inspection, not interactive click testing. UI appearance and operational mapping must be verified in Codespaces after pulling the changes.

## Fixes in this update

| Issue | Implementation | Testing needed |
| --- | --- | --- |
| Vehicle category cards clip the counts and arrows | Responsive, content-height cards with spacing for illustration, category and bottom counter | Test 1920 px, 1440 px, 768 px and 375 px |
| OpenFreeMap tiles can be inaccessible in Codespaces | Keep the MapLibre viewer and add a fully usable saved-location directory as a fallback | Test failed and successful tile loads |
| Need Google Maps | Each authorized saved workshop and assistance coordinate has an external Google Maps link and Get Directions link | Verify links for locations stored in the database |
| Need device location | Explicit browser-geolocation action. Device location is not sent to the dealer unless submitted separately in a roadside assistance request | Test allow/deny permissions on HTTPS |
| Need Bangla and English | EN / বাংলা toggle on login and dashboard with locally remembered preference; major navigation, form, status, vehicle and workflow labels translated | Review customer/dealer translations; auxiliary data-generated strings may remain English |

## Feature audit

| Module | Code-backed status | Caveat |
| --- | --- | --- |
| Dealer and customer login | Implemented in Express and PostgreSQL | Local demo password 1234 is never safe to deploy publicly |
| Vehicle inventory | Implemented; Car, Motorcycle, CNG, Truck, Bus | Records belong to database; not 3D scans |
| Owner access | SQL-scoped overview, service/documents/roadside by customer identity | Retest access for multiple customer accounts |
| Sales and ownership | Dealer sale records linked to a customer | Transfers do not grant GPS permission automatically |
| Service centers and package prices | CRUD and customer display | Opening hours/prices are dealer-provided, not externally verified |
| Service bookings | Owner submits; dealer updates progress | Confirmed workshop charges must come from records |
| Roadside assistance and dispatch | Digital request, team assignment and manual ETA | Does not actually send a truck or track technicians |
| Service history | Database records | Retest completed jobs are recorded once |
| Maintenance and document expiry | Reminders derived from saved data during app API activity | No independent recurring background job or SMS/email |
| In-app notifications | PostgreSQL/Socket.IO | Socket connected is not GPS tracking |
| Saved locations | MapLibre + directory and Google Maps links | OpenFreeMap may be inaccessible; Google Maps links provide usable external viewing |
| Vehicle GPS tracking | Not implemented | Requires a GPS device/provider, consent, data stream, scoped authorization, retention and revocation |
| English/Bangla | Added; most navigation, forms and headline workflows | Additional free-form descriptions and backend-generated text may remain English |
| Production deployment | Not complete | Security, hosting, backups, HTTPS and credentials must be hardened |

## Recommended completion order

1. Test visual overflow, hover states, responsive Bangla headings, login and map fallback in Codespaces.
2. Test dealer/customer flow end-to-end: register customer, add vehicle, sell/assign, customer ownership, service booking, completed service, roadside dispatch and document renewal.
3. Review authorization for two separate customer accounts and verify no cross-customer data leaks.
4. Add safe production password policy, rate limiting, CSRF strategy, audit logs, backups, production migration plan and monitored deployment. CI installation logs have reported high-severity advisories; triage with npm audit, not forced breaking upgrades.
5. Decide whether the GPS product needs real vehicle hardware integration or a consent-based temporary phone-location-share prototype; do not claim Google Maps itself tracks cars.
6. Complete human-reviewed bilingual copy including message templates and locale-aware dates.
7. Profile animated RGB cursor and sidebar on mobile and lower-powered browsers; honor reduced-motion settings.

## How to check

In Codespaces run the commands separately:

    git pull origin main
    npm install
    npm run demo

Open the **forwarded port 5173**. Port 4000 is only the API. Switch between Dealer/Customer and EN/বাংলা, review the five vehicle cards, and open Locations Map.

Official Google Maps URLs can display coordinates and directions without an API key: https://developers.google.com/maps/documentation/urls/get-started .

Custom embedded Google Maps JavaScript is distinct and normally needs key/billing: https://developers.google.com/maps/get-started .

OpenFreeMap/MapLibre reference: https://openfreemap.org/quick_start/ .

This is a code-backed audit plus automated tests, **not** a complete interactive visual test or production security audit.
