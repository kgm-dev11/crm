# PV Holidays & Trips CRM — Master Project Context & Codebase Handover Audit

> **Document Purpose**: Single source of truth for continuing development of **PV Holidays & Trips CRM**, specifically before starting **Phase 5B – Professional Manual Quotation System**.
> **Audit Type**: Read-only codebase inspection (zero application code modified, zero migrations executed, zero secrets printed).
> **Audit Date**: 2026-12-21

---

## Status Classification Key

- **COMPLETED AND VERIFIED** — Implemented across layers and verified by automated/API script or build output.
- **IMPLEMENTED BUT NOT VERIFIED** — Implemented in code; requires live browser UI confirmation.
- **PARTIALLY IMPLEMENTED** — Core path exists, with documented missing endpoints, UI controls, or fields.
- **FRONTEND ONLY** — UI exists without backend API persistence.
- **DEMO DATA ONLY** — Uses static seed/in-memory arrays from `client/src/data/seedData.js`.
- **NOT IMPLEMENTED** — Absent or stubbed router only.
- **CRITICAL ISSUE** — Production security, data integrity, or confidentiality blocker.

---

## 1. Project Overview

PV Holidays & Trips CRM is an npm-workspaces monorepo managing the travel agency lifecycle:

```text
Lead Enquiry → Customer → Trip → Itinerary → Quotation → Approval →
Booking → Payments → Operations → Trip Completion → Customer Feedback
```

- **Neon Project Reference** (per project specification; credentials never printed):
  - Organization ID: `org-nameless-mountain-71838395`
  - Project ID: `still-waterfall-27937602`
  - Branch: `production`
  - Migration applied: `server/prisma/migrations/20261219100654_init_crm_schema/migration.sql`

---

## 2. Actual Technology Stack

| Layer | Technologies (`package.json`) |
|---|---|
| **Monorepo** | npm workspaces (`client`, `server`), `concurrently ^9.1.2`, Node.js `>=20.0.0` (verified `v22.20.0`) |
| **Frontend (`client/`)** | React `^19.0.0`, Vite `^6.2.4` (resolved `6.4.6`), JavaScript (ESM), Tailwind CSS `^3.4.17`, `class-variance-authority`, `clsx`, `tailwind-merge`, React Router DOM `^7.4.1`, Axios `^1.8.4`, React Hook Form `^7.55.0`, Zod `^3.24.2`, `@hookform/resolvers ^5.0.1`, Recharts `^2.15.3`, Lucide React `^0.487.0` |
| **Backend (`server/`)** | Node.js (ESM), Express `^4.21.2`, Prisma ORM `^6.6.0` (`@prisma/client` resolved `6.19.3`), Zod `^3.24.2`, `cors ^2.8.5`, `dotenv ^16.5.0`, `helmet ^8.1.0`, `morgan ^1.10.0` |
| **Database** | Neon PostgreSQL (`DATABASE_URL` pooled + `DATABASE_URL_UNPOOLED` direct URL in `server/.env`) |
| **PDF Generation** | **Browser print only** (`window.print()` + `@media print` in `client/src/index.css`). No PDF library installed. |

---

## 3. Actual Folder Structure

```text
pv-holidays-crm/
├── package.json                          # Root workspace scripts (dev, build, prisma:*)
├── .env.example                          # Placeholder env template
├── .gitignore
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   └── PV_HOLIDAYS_CRM_MASTER_HANDOVER.md  # This document
├── client/
│   ├── index.html
│   ├── jsconfig.json
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js                    # Proxies /api -> http://localhost:5000
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                       # BrowserRouter -> ToastProvider -> CrmProvider -> AppRoutes
│       ├── index.css                     # Light SaaS theme vars + @media print rules
│       ├── layouts/AppLayout.jsx
│       ├── routes/
│       │   ├── AppRoutes.jsx             # 21 routes
│       │   └── navigation.js             # Sidebar groups & icons
│       ├── context/
│       │   ├── CrmContext.jsx            # Hybrid live-API + fallback state store
│       │   └── ToastContext.jsx          # Toast notifications
│       ├── services/
│       │   ├── api.js                    # Axios instance (baseURL: '/api')
│       │   ├── crmApi.js                 # Typed REST client helpers
│       │   └── healthService.js
│       ├── hooks/useHealthStatus.js
│       ├── lib/utils.js                  # cn, formatCurrency (INR), date helpers
│       ├── data/
│       │   ├── seedData.js               # Demo fallback data & UI constants
│       │   └── demoDashboard.js          # UNUSED leftover from Phase 1
│       ├── components/
│       │   ├── ui/                       # badge, button, card, dialog, empty-state, input, label, select, tabs, textarea
│       │   ├── common/                   # ModulePlaceholder, PageHeader, StatCard, StatusBadge
│       │   ├── layout/                   # Sidebar, Topbar
│       │   └── leads/                    # LeadFormModal
│       └── pages/
│           ├── dashboard/DashboardPage.jsx
│           ├── leads/LeadsPage.jsx
│           ├── customers/{CustomersPage,CustomerProfilePage}.jsx
│           ├── tasks/TasksPage.jsx
│           ├── packages/{PackagesPage,PackageDetailPage}.jsx
│           ├── itinerary/ItineraryBuilderPage.jsx
│           ├── quotations/{QuotationsPage,QuotationPreviewPage}.jsx
│           ├── bookings/{BookingsPage,BookingDetailPage}.jsx
│           ├── operations/TripOperationsPage.jsx
│           ├── suppliers/SuppliersPage.jsx
│           ├── documents/DocumentsPage.jsx
│           ├── finance/{InvoicesPage,PaymentsPage,ExpensesPage}.jsx
│           ├── reports/ReportsPage.jsx
│           ├── employees/EmployeesPage.jsx
│           └── settings/SettingsPage.jsx
└── server/
    ├── package.json
    ├── prisma/
    │   ├── schema.prisma                 # 42 models, 16 enums
    │   ├── seed.js                       # Idempotent dev seed (guarded against NODE_ENV=production)
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20261219100654_init_crm_schema/migration.sql
    ├── scripts/
    │   ├── inspect-db.js
    │   ├── verify-apis.js
    │   └── verify-phase4-workflow.js
    └── src/
        ├── app.js                        # Express factory & route registration
        ├── server.js                     # HTTP server + graceful shutdown
        ├── config/{env,database}.js      # Env loader (Zod) & Prisma singleton
        ├── middleware/{errorHandler,notFound,requestLogger,validate}.js
        ├── utils/{ApiError,asyncHandler,enumMappers,moduleStub}.js
        └── modules/
            ├── health/{health.routes,health.controller}.js
            ├── users/user.routes.js
            ├── customers/customer.{routes,controller,service,validation}.js
            ├── leads/lead.{routes,controller,service,validation}.js
            ├── tasks/task.{routes,controller,service,validation}.js
            ├── packages/package.{routes,controller,service,validation}.js
            ├── dashboard/dashboard.{routes,controller,service}.js
            ├── trips/trip.routes.js
            ├── itineraries/itinerary.routes.js
            ├── quotations/quotation.{routes,service}.js
            ├── bookings/booking.routes.js
            ├── payments/payment.routes.js
            └── operations/operation.routes.js
```

---

## 4. Database Model Inventory & Relations

Verified directly from `server/prisma/schema.prisma`: **42 models, 16 enums** (`43` tables in Neon including `_prisma_migrations`).

### Models by Domain
1. **User & Access (6)**: `User`, `Role`, `Permission`, `RolePermission`, `UserRoleAssignment`, `AuditLog`
2. **Customer Management (3)**: `Customer`, `Traveller`, `CustomerNote`
3. **Lead Management (4)**: `LeadSource`, `Lead`, `LeadActivity`, `LeadAssignment`
4. **Follow-up Management (3)**: `Task`, `Activity`, `Reminder`
5. **Travel Management (6)**: `TravelPackage`, `PackageDestination`, `Trip`, `Itinerary`, `ItineraryDay`, `ItineraryItem`
6. **Quotation Management (3)**: `Quotation`, `QuotationItem`, `QuotationVersion`
7. **Booking Management (3)**: `Booking`, `BookingTraveller`, `BookingStatusHistory`
8. **Supplier Management (3)**: `Supplier`, `SupplierRate`, `SupplierReservation`
9. **Trip Operations (5)**: `OperationalTask`, `VehicleAssignment`, `HotelReservation`, `TravelDocument`, `Voucher`
10. **Finance (4)**: `Invoice`, `InvoiceItem`, `Payment`, `Expense`
11. **Feedback (2)**: `Feedback`, `Review`

### Enums (16)
`LeadStatus`, `TaskType`, `TaskStatus`, `TaskPriority`, `TripStatus`, `ItineraryItemType`, `QuotationStatus`, `BookingStatus`, `SupplierCategory`, `ReservationStatus`, `DocumentType`, `VoucherType`, `InvoiceStatus`, `PaymentMethod`, `PaymentStatus`, `PackageStatus`.

### Key Standards Observed
- **Primary keys**: All models use UUID (`@id @default(uuid()) @db.Uuid`).
- **Financial precision**: All monetary fields use `@db.Decimal(12, 2)` (no `Float`).
- **Dates**: Calendar dates use `@db.Date`; timestamps use `DateTime`.
- **Immutable payments**: `Payment` rows are append-only; booking `advancePaid` and `balance` are computed dynamically from `payments`.
- **Document safety**: `TravelDocument` stores `storageKey`, `fileUrl`, `mimeType`, `fileSize` only (no binary blobs).

### Important Schema Gaps for Phase 5B
- **`QuotationItem`** currently has **only** `category`, `description`, `quantity`, `unitCost`, `totalCost`. It does **NOT** separately store:
  - `supplierCost` (purchase cost) vs `sellingPrice` (customer-facing price)
  - `markupType` (`FIXED` / `PERCENTAGE`) & `markupValue`
  - `supplierId` reference (optional link to `Supplier`)
  - `unitType` (`PER_PERSON`, `PER_ROOM`, `PER_NIGHT`, `PER_DAY`, `FLAT`)
  - `nights` / `rooms` / `adults` / `children` pricing breakdown
  - `taxRate` / `isTaxable` per line item
  - `isInternal` / customer visibility flag
- **`Quotation`** currently lacks:
  - `sentAt`, `approvedAt`, `approvedById`, `rejectedAt` timestamps
  - `consultantId` / `createdById` link to `User`
  - `taxRate` (percentage GST config), `discountType` (`FIXED`/`PERCENTAGE`), `discountValue`
  - `paymentTerms`, `cancellationPolicy` (currently hardcoded text on printout)
  - `hotelSummary`, `roomCategory`, `roomsCount`, `mealPlan`, `transportSummary`
  - `internalNotes` separated from customer-facing `termsNotes`
  - `totalSupplierCost` (explicit stored internal cost total)
- **No `CompanySettings` model** for company name, logo URL, GSTIN, address, bank details, and default terms.
- **No `QuotationTemplate` model** for the planned 10 reusable quotation templates.

---

## 5. Backend API Inventory

| Module | File(s) | Endpoints | Transactions / Guards | Status |
|---|---|---|---|---|
| **Health** | `modules/health/*` | `GET /api/health`, `GET /api/health/db` (aliased `/api/v1/health*`) | Live `$queryRaw` check | COMPLETED AND VERIFIED |
| **Employees** | `modules/users/user.routes.js` | `GET /api/employees` | Read-only active users | COMPLETED AND VERIFIED |
| **Customers** | `modules/customers/*` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` | Zod validation, blocks delete if bookings/invoices exist (`409`) | COMPLETED AND VERIFIED |
| **Leads** | `modules/leads/*` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status`, `POST /:id/convert`, `GET /:id/activities`, `POST /:id/activities`, `DELETE /:id` | Transactional conversion, duplicate guard (`409`), customer dedup by email/phone | COMPLETED AND VERIFIED |
| **Tasks** | `modules/tasks/*` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/complete` | Missing `DELETE /api/tasks/:id` | PARTIALLY IMPLEMENTED |
| **Packages** | `modules/packages/*` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` | Zod validation | COMPLETED AND VERIFIED |
| **Trips** | `modules/trips/trip.routes.js` | `GET /`, `GET /:id`, `POST /` | Missing `PUT`/`DELETE` | PARTIALLY IMPLEMENTED |
| **Itineraries** | `modules/itineraries/itinerary.routes.js` | `GET /`, `GET /:id`, `POST /`, `PUT /:id` | Updates linked `Trip` header fields in same transaction; missing `DELETE` | COMPLETED AND VERIFIED |
| **Quotations** | `modules/quotations/*` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id/status`, `POST /:id/approve`, `POST /:id/convert-to-booking` | `Prisma.Decimal` math, Title Case status mapping, invalid transition guard (`400`), duplicate booking guard (`409`); **missing `PUT /:id`, `POST /:id/duplicate`, `DELETE /:id`, PDF endpoint** | PARTIALLY IMPLEMENTED |
| **Bookings** | `modules/bookings/booking.routes.js` | `GET /`, `GET /:id`, `PATCH /:id/status` | Live payment balance calc + `BookingStatusHistory` | COMPLETED AND VERIFIED |
| **Payments** | `modules/payments/payment.routes.js` | `GET /`, `GET /:id/receipt`, `POST /` | Immutable ledger, overpayment guard (`400`), invoice status sync; **no refund endpoint** | COMPLETED AND VERIFIED |
| **Operations** | `modules/operations/operation.routes.js` | `GET /`, `POST /:bookingId/hotel`, `POST /:bookingId/vehicle`, `POST /:bookingId/tasks`, `PATCH /tasks/:taskId/toggle` | Live readiness % calculation | COMPLETED AND VERIFIED |
| **Dashboard** | `modules/dashboard/*` | `GET /summary`, `GET /revenue`, `GET /recent-activities`, `GET /upcoming-trips` | Live DB aggregates | COMPLETED AND VERIFIED |
| **Auth** | `app.js` stub | `/api/auth` | Stub router only | **NOT IMPLEMENTED (CRITICAL ISSUE)** |
| **Finance (Invoices/Expenses)** | `app.js` stub | `/api/finance` | Stub router only | NOT IMPLEMENTED |
| **Suppliers / Documents / Vouchers / Settings / Reports** | — | — | No routes registered | NOT IMPLEMENTED |

---

## 6. Frontend Page Inventory (21 Routes)

| Route | Component | Data Source | Status |
|---|---|---|---|
| `/` | `DashboardPage.jsx` | Live API (`dashboardSummary`, `dashboardRevenue`, `upcomingTripsLive`, `activities`); 6-mo trend falls back to `MONTHLY_TRENDS` | PARTIALLY IMPLEMENTED |
| `/leads` | `LeadsPage.jsx` | Live API + `POST /api/leads/:id/convert` | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/customers` | `CustomersPage.jsx` | Live API | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/customers/:customerId` | `CustomerProfilePage.jsx` | Live API (`noteDraft` reset fixed in Phase 5A) | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/tasks` | `TasksPage.jsx` | Live API (`deleteTask` is local-state only!) | PARTIALLY IMPLEMENTED |
| `/packages` | `PackagesPage.jsx` | Live API (create/list; no edit/deactivate UI) | PARTIALLY IMPLEMENTED |
| `/packages/:packageId` | `PackageDetailPage.jsx` | Live API (CTA links do not pass package context) | PARTIALLY IMPLEMENTED |
| `/itineraries` | `ItineraryBuilderPage.jsx` | Live API (`PUT /:id` saves header + days + activities; no Create New UI) | PARTIALLY IMPLEMENTED |
| `/quotations` | `QuotationsPage.jsx` | Live API (`POST /`, awaited status dropdown) | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/quotations/:quotationId` | `QuotationPreviewPage.jsx` | Live API (margin hidden from printout; Send/Approve/Convert buttons wired) | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/bookings` | `BookingsPage.jsx` | Live API (awaited status dropdown) | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/bookings/:bookingId` | `BookingDetailPage.jsx` | Live API | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/operations` | `TripOperationsPage.jsx` | Live API (checklist toggle persists; no hotel/vehicle create forms) | PARTIALLY IMPLEMENTED |
| `/suppliers` | `SuppliersPage.jsx` | `seedData.js` only | DEMO DATA ONLY |
| `/documents` | `DocumentsPage.jsx` | `seedData.js` only | DEMO DATA ONLY |
| `/finance/invoices` | `InvoicesPage.jsx` | `seedData.js` only | DEMO DATA ONLY |
| `/finance/payments` | `PaymentsPage.jsx` | Live API + printable receipt modal (`GET /:id/receipt`) | IMPLEMENTED BUT NOT VERIFIED (browser) |
| `/finance/expenses` | `ExpensesPage.jsx` | `seedData.js` only | DEMO DATA ONLY |
| `/reports` | `ReportsPage.jsx` | Hybrid (`seedData.js` expenses/trends + live payments/leads) | PARTIALLY IMPLEMENTED |
| `/employees` | `EmployeesPage.jsx` | Live read-only `GET /api/employees` | PARTIALLY IMPLEMENTED |
| `/settings` | `SettingsPage.jsx` | Read-only hardcoded company info + live DB health check | FRONTEND ONLY |

---

## 7. Complete Business Workflow Status

| Step | Backend | Frontend | Verified |
|---|---|---|---|
| Lead creation | `POST /api/leads` | `LeadFormModal.jsx` | COMPLETED AND VERIFIED (API) |
| Lead → Customer + Trip conversion | `POST /api/leads/:id/convert` (tx, 409 guard) | `LeadsPage.jsx` wired | COMPLETED AND VERIFIED (API) |
| Follow-up / task create & complete | `POST /api/tasks`, `PATCH /:id/complete` | `TasksPage.jsx` | COMPLETED AND VERIFIED (API) |
| Itinerary edit & header save | `PUT /api/itineraries/:id` (updates `Trip` too) | `ItineraryBuilderPage.jsx` | COMPLETED AND VERIFIED (API) |
| Quotation create (Decimal math) | `POST /api/quotations` | `QuotationsPage.jsx` | COMPLETED AND VERIFIED (API) |
| Quotation mark Sent / Approve | `PATCH /:id/status`, `POST /:id/approve` | `QuotationPreviewPage.jsx` | COMPLETED AND VERIFIED (API) |
| Invalid transition blocked | `400` (`APPROVED → DRAFT`) | Awaited error toast | COMPLETED AND VERIFIED (API) |
| Quotation → Booking conversion | `POST /:id/convert-to-booking` (tx, 409 guard) | `QuotationPreviewPage.jsx` | COMPLETED AND VERIFIED (API) |
| Payment recording + overpayment guard | `POST /api/payments` (`400` if > balance) | `PaymentsPage.jsx` | COMPLETED AND VERIFIED (API) |
| Payment receipt | `GET /api/payments/:id/receipt` | Receipt modal on `PaymentsPage.jsx` | COMPLETED AND VERIFIED (API) |
| Hotel/vehicle/checklist operations | `POST /:bookingId/*`, `PATCH /tasks/:id/toggle` | Toggle only in UI | PARTIALLY IMPLEMENTED |

---

## 8. Quotation & Pricing Architecture (Phase 5B Baseline)

**Current Implementation** (`server/src/modules/quotations/quotation.service.js`):
- `QuotationItem.unitCost` and `QuotationItem.totalCost` **currently represent internal cost components** (e.g. Hotel `20000`, Transport `10000`, Activities `6000`, Other `2000` = `38000`).
- `Quotation.marginAmount` is a **single flat rupee markup** (`8000`).
- `computeQuotationTotals()` computes:
  ```text
  itemsSubtotal = SUM(round2(item.unitCost * max(1, item.quantity)))
  subtotal      = round2(itemsSubtotal + marginAmount)   // 38000 + 8000 = 46000
  taxableAmount = round2(subtotal - discountAmount)      // 46000 - 0    = 46000
  total         = round2(taxableAmount + taxAmount)      // 46000 + 2000 = 48000
  ```
- **Customer-facing PDF safety**: `QuotationPreviewPage.jsx` hides `marginAmount` and hides `item.unitCost`/`item.totalCost`. It shows **Included Services** (descriptions only) and the `subtotal → discount → taxableAmount → tax → total` summary.
- **API confidentiality gap**: `GET /api/quotations` and `GET /api/quotations/:id` still return `marginAmount` and `items[].unitCost` in JSON because there is **no authentication/RBAC yet** to differentiate internal employees from customers.

**What Phase 5B Must Build on Top of This**:
- Separate `supplierCost` (internal) vs `sellingPrice` (customer-facing) **per line item**, supporting `FIXED` and `PERCENTAGE` markup, unit pricing (`per person`, `per room`, `per night`, `flat`), adult/child counts, configurable GST `%`, and customer-facing vs internal notes.
- Dedicated public/customer-safe projection (stripping all internal fields server-side).
- `PUT /api/quotations/:id` (edit + create new `QuotationVersion`), `POST /api/quotations/:id/duplicate`, `DELETE /api/quotations/:id`.

---

## 9. Authentication, Security & Data Integrity Assessment

| Area | Status | Risk |
|---|---|---|
| **Authentication** (`/api/auth`) | NOT IMPLEMENTED (stub router) | **CRITICAL ISSUE** |
| **RBAC / Role Enforcement** | NOT IMPLEMENTED (tables exist, no middleware) | **CRITICAL ISSUE** |
| **API Authorization** | All routes open without token check | **CRITICAL ISSUE** |
| **Supplier Cost & Margin API Confidentiality** | Returned in unauthenticated `/api/quotations` JSON | **HIGH** |
| **Customer PDF Confidentiality** | Fixed in Phase 5A (`QuotationPreviewPage.jsx`) | COMPLETED (UI) |
| **Input Validation** | Zod middleware (`validate.js`) on routes | COMPLETED |
| **SQL Injection Protection** | Prisma parameterized queries throughout | COMPLETED |
| **Secrets Management** | `.env` gitignored; `env.js` validates env vars | COMPLETED |
| **Audit Logging** | `AuditLog` written on lead convert, quotation status, booking convert, payment | PARTIALLY IMPLEMENTED |
| **Error Handling** | Centralized `errorHandler.js` + `ApiError.js` + `asyncHandler.js` | COMPLETED |
| **Reference Code Race Condition** | Uses `count() + offset` in create routes | MEDIUM (concurrency risk) |

---

## 10. PDF Generation Status

- **Current**: Browser `window.print()` only (`QuotationPreviewPage.jsx`, `PaymentsPage.jsx` receipt modal) with `@media print` CSS in `client/src/index.css`.
- **Not implemented**: Server-side binary PDF generation/download (`pdfkit`/`puppeteer`/`@react-pdf/renderer`), company logo upload, storing generated PDFs in `TravelDocument`, multi-page header/footer pagination guarantees.

---

## 11. Testing & Build Results (Latest Verified)

- `npm run prisma:validate` → **PASSED** (`The schema at prisma\schema.prisma is valid`).
- `npm run build` → **PASSED** (`2136 modules transformed`, `✓ built in 11.08s`, `dist/assets/index-D0DmDAAe.js 1,008.25 kB`, non-blocking chunk-size warning).
- `node server/scripts/verify-phase4-workflow.js` → **PASSED** (all 13 workflow steps + 4 negative guards: duplicate lead convert `409`, unapproved booking `400`, invalid status transition `400`, duplicate booking `409`, overpayment `400`, receipt check `200`, cleanup `OK`).
- **Not verified in this audit**: Live visual browser click-through across every page and print-to-PDF pagination in Chrome/Edge.

---

## 12. UI Consistency Notes

The codebase already follows the target light SaaS design system (`client/src/index.css`): `#F8FAFC` background, `#FFFFFF` cards, `#0F172A` foreground, `#64748B` muted text, `#E2E8F0` borders, `#2563EB` blue primary accent. Minor inconsistencies noted:
- `client/src/data/demoDashboard.js` is unused and can be deleted during cleanup.
- Some modules (`Suppliers`, `Documents`, `Invoices`, `Expenses`) display realistic demo data without an explicit "Demo Data" banner in the header.
- Vite bundle exceeds 500 kB due to no lazy route splitting yet.

---

## 13. Recommended Next Development Phases

1. **Phase 5B — Professional Manual Quotation System** (immediate next):
   - Stage 1: Supplier cost vs customer selling price + markup engine (`FIXED`/`PERCENTAGE`), unit pricing (room/night/pax), GST `%`, internal vs customer notes, safe API projections.
   - Stage 2: Quotation edit/revise (`PUT /api/quotations/:id` + `QuotationVersion` increment), duplicate (`POST /:id/duplicate`), multi-option quotations, inclusions/exclusions/terms editor.
   - Stage 3: Server-side PDF download + company branding settings (`CompanySettings`).
2. **Phase 5C — Operational Completeness**: `/trips` page, Create New Itinerary UI, hotel/vehicle/task creation forms in `TripOperationsPage`, `DELETE /api/tasks/:id`.
3. **Phase 6 — Remaining Backend CRUD**: `Suppliers`, `SupplierRate`, `Invoices`, `Expenses`, `TravelDocument`, `Voucher`, `Reports`.
4. **Phase 7 — Auth & RBAC**: Password hashing (`bcrypt`/`argon2`), JWT/cookie auth, middleware enforcing existing `Role`/`Permission` tables.
5. **Phase 8 — 10 Reusable Quotation/Package Templates & Optional AI Drafts**.

---

## 14. Exact Files to Reuse in Phase 5B

- **Prisma**: `server/prisma/schema.prisma` (`Quotation`, `QuotationItem`, `QuotationVersion`, `Supplier`, `SupplierRate`, `Trip`, `Itinerary`)
- **Backend**: `server/src/modules/quotations/quotation.service.js`, `quotation.routes.js`, `server/src/utils/enumMappers.js`, `server/src/middleware/validate.js`, `server/src/utils/ApiError.js`
- **Frontend**: `client/src/services/crmApi.js`, `client/src/context/CrmContext.jsx`, `client/src/pages/quotations/QuotationsPage.jsx`, `client/src/pages/quotations/QuotationPreviewPage.jsx`, `client/src/components/ui/*`

---

## 15. Safe Database Migration Recommendations (For Phase 5B — Do NOT Apply Yet)

When Phase 5B begins, prefer **purely additive, backward-compatible nullable/defaulted columns** (no dropped columns, no resets):
- On `quotation_items`: add `supplier_cost Decimal(12,2)?`, `selling_price Decimal(12,2)?`, `markup_type String?`, `markup_value Decimal(12,2)?`, `unit_type String?`, `supplier_id Uuid?`, `tax_rate Decimal(5,2)?`, `is_visible_to_customer Boolean @default(true)`.
- On `quotations`: add `total_supplier_cost Decimal(12,2)?`, `tax_rate Decimal(5,2)?`, `discount_type String?`, `discount_value Decimal(12,2)?`, `payment_terms String?`, `cancellation_policy String?`, `internal_notes String?`, `sent_at DateTime?`, `approved_at DateTime?`, `approved_by_id Uuid?`, `consultant_id Uuid?`.
- New optional table: `company_settings` (singleton branding, logo URL, GSTIN, default terms).
- Test every migration on a **separate Neon dev branch** before applying to `production`.
