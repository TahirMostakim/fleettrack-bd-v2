# FleetTrack BD — Premium 3D Showroom Blueprint

## Brief and reference

The user-supplied Toyota/HexaCoder screenshot is the visual reference: a rounded floating top navigation, a large dark burgundy 3D stage, model controls, a floating settings panel on the right and a black bottom action dock. Adapt the visual language to the original FleetTrack BD logo and a functional vehicle-management application; do not reproduce Toyota branding, model images or copyrighted renderings.

**Product goal:** A substantial, defensible CSE internship project, not a static animation. Real workflows are supported by the existing Express + PostgreSQL API. Dealer and owner accounts have different permissions.

## Current architecture

| Layer | Software | Purpose |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite | Forms, routes/views, dealer/owner UI |
| Three-dimensional stage | Three.js WebGL | Real geometry, lighting, orbit/zoom, five vehicle concepts |
| Maps | MapLibre / OpenFreeMap | Saved service locations and owner-shared roadside pins |
| API | Express + Zod | Real authorization, validation and business rules |
| Database | PostgreSQL | Vehicles, ownership, customers, sales, service, documents |
| Real-time | Authenticated Socket.IO | Connection-aware change notifications |
| Icons | Lucide + author-created SVG | Consistent symbols and illustrations |
| Visual system | Page themes and scoped CSS | Dark showroom, glass tools, clean readable records |

The actual 3D models are **original procedural concept geometry**, not fake flat images. They are not specific real-world vehicle makes/models, manufacturer-approved recommendations or accurate vehicle scans.

## Visual hierarchy

1. **Floating pill top bar**: original user-supplied logo left, role-permitted navigation in the center, live connection badge, notifications and role-switch login on the right. Responsive hamburger drawer opens the animated legacy sidebar; keyboard navigation remains available.
2. **Cinematic stage**: near-black / burgundy gradient, moving ambient aurora, shadowed 3D pedestal, 3D category switch for Car / Motorcycle / CNG / Truck / Bus, 3D rotation / zoom / reset / pause / fullscreen.
3. **Right info panel**: category metrics derived from actual database records, five *concept-only* paint swatches and actual authorized vehicle details. No fabricated GPS locations.
4. **Bottom CTA dock**: relevant existing actions — Vehicles, Service, Documents, Locations, and one role/context-specific CRUD action.
5. **Below the stage**: retain readable business forms, data tables, and section-specific layouts (appointments timeline, expiry monitor, dispatch queue, and so on). The 3D area is a visual front-end to the existing data, not a replacement for it.

## Per-page interaction contract

| Page | 3D / visual mode | Genuine user action |
| --- | --- | --- |
| Overview | Full-scale showroom, fleet KPIs | Authorized vehicle registration or service booking |
| Vehicle Inventory | Large 5-category tiles + full showroom | Dealer chooses type, enters manufacturer/model/VIN/engine/mileage, persists to database; owner filters their *own* vehicles |
| Sales / Ownership | Handover strip + stage | Dealer records invoice, vehicle sale and customer link |
| Customers | Profile previews + stage | Dealer adds customers / owns customer relationships |
| Service Bookings | Booking status timeline + stage | Owner requests; dealer confirms and completes |
| Roadside | Emergency/dispatch status indicators + stage | Request, assign, update; manual actual ETA only |
| Service History | Digital maintenance booklet + stage | Actual completed service records |
| Service Centers | Workshop cards + map context + stage | Dealer configures centers/prices, owner views centers |
| Documents | Expiry status tiles + stage | Dealer records/renews document metadata |
| Notifications | Inbox badges + stage | Authenticated in-app events, mark read |
| Locations Map | Saved pin counts + stage and MapLibre | Saved workshop coordinates and shared assistance pins only |

Do not claim the logo/3D visual or normal map is a live GPS feed. Hardware + authorized GPS provider + explicit revocable consent would be required for real vehicle tracking.

## Implemented files

- **web/src/App.tsx** — navigation, app state, role permission, existing record operations, triggers the showrooms.
- **web/src/PremiumShowroom.tsx** — large cinematic stage layout, category switching, database metrics, right control panel, bottom action dock and saved-record overlay.
- **web/src/ThreeVehicleStage.tsx** — actual WebGL mesh models for all five vehicle categories, lighting, 3D ground, orbit controls, fullscreen, color selection and no-WebGL fallback.
- **web/src/VehicleTypePicker.tsx** — oversized category-select cards and filtered owner inventory.
- **web/src/PageJourney.tsx** — contextual layouts for business workflows.
- **web/src/SidebarFleetBackdrop.tsx** — looping car/bike/CNG/truck/bus artwork in the responsive sidebar.
- **web/src/PointerLightTrail.tsx** — desktop RGB cursor trail; reduced-motion and touch disabled.
- **web/src/showroom.css** — showroom and top-nav layout, responsiveness, motion and paint panel styling.
- **web/src/page-themes.css / page-journey.css / vehicle-picker.css** — section palettes, forms and cards.
- **web/src/brand-logo.css / motion-effects.css** — use original logo, optional floating and shine without artificial bloom.

## Asset inventory

### Supplied or generated as source code (working now)
- User-supplied original FleetTrack BD logo: **web/public/assets/fleettrack-logo.webp**.
- Five category-specific Three.js models generated from geometry by this project; no other licensed model is needed to run.
- Signed-in iconography and SVG/Three-generated pictograms.
- Soft reflection stage and ambient gradients; no large background MP4 is necessary for the currently implemented version.
- Map icons, location pins and service icons from existing code.

### Higher-fidelity optional upgrade (needs licensed source assets)
The supplied screenshot uses a high-detail SUV model. **Photorealistic models have not been added to the repo.** To achieve that fidelity, obtain a properly licensed, optimized GLB per category:

| Proposed path | Asset requirement |
| --- | --- |
| web/public/models/car.glb | Brand-neutral modern car or SUV exterior |
| web/public/models/motorcycle.glb | Motorcycle with modeled body, wheels, headlight |
| web/public/models/cng.glb | Bangladesh-appropriate CNG three-wheeler |
| web/public/models/truck.glb | Cargo truck with distinctive cab/container |
| web/public/models/bus.glb | Passenger bus with accurate exterior glass and wheels |

Recommended target: optimized 20k–90k polygons, approximately 3–6 MB or less per model, physically based materials, compressed textures, standardized scale and pivot, wheels touching y=0, vehicle front facing +X. Source, license, author and attribution must be recorded before use. Optional additions: compact environment/HDRI, wheel turntable shadow map, workshop facade and service van. No remote arbitrary paid assets should be embedded without permission.

**Next technical milestone if models are sourced:** introduce on-demand GLBLoader with progressive loading and fallback to the existing procedural models. Keep model geometry and database schema independent.

## States and constraints

- User chooses 3D vehicle category; it changes the showroom **concept model** and category filter metrics, not a real vehicle's registered make/model.
- Concept paint swatches affect only the illustration, never vehicle records.
- The **Saved vehicles** overlay reads actual role-scoped database values only.
- All navigation tabs and bottom CTA buttons must perform real navigation or open existing authorized forms.
- Vehicle registration requires the actual make, model, chassis/VIN, engine number, odometer. Manufacturer service intervals are optional and must not be invented.
- Live badge is tied to actual Socket.IO connection; "live GPS" must never be inferred.
- No invented locations, opening hours, technician availability, ETA, manufacturer service requirements or review ratings.
- 3D failure must never break authentication, forms, payments, or map; graceful fallback.
- Preserve keyboard access, visible focus, reduced-motion preference and high-contrast form text.

## QA / deployment acceptance

- [ ] GitHub CI: npm install; npm run build; npm test.
- [ ] Dealer and owner real logins work with running PostgreSQL and API.
- [ ] Floating navbar works on desktop; drawer works on mobile.
- [ ] All five models show, orbit and zoom; reset, paint switch and fullscreen work.
- [ ] The saved-record overlay never shows other customers' private vehicles.
- [ ] All forms and business workflows remain functional; check sale, service booking and dispatch.
- [ ] Verify no-WebGL fallback, reduced-motion and small-screen layout.
- [ ] Map shows valid OpenFreeMap tiles and only saved authorized coordinates.
- [ ] Browser screenshot review for overflow, quality, real 3D lighting and performance.

## Quick start

From the Codespaces project root, pull GitHub main, run npm install, then npm run demo. Open the **forwarded 5173** port for the website, not API port 4000. For a permanent public site, the database, API and frontend require real deployment and stronger credentials; the local password 1234 is strictly a development-only demo.

This blueprint separates **implemented real 3D source geometry** from **future optional photoreal GLB content** and keeps functionality grounded in actual FleetTrack API data.
