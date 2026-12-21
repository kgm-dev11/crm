# PV Holidays & Trips CRM — Architecture Overview

## Business Workflow

```text
Customer Enquiry → Lead Creation → Customer Profile → Follow-up →
Trip Planning → Itinerary Creation → Quotation Generation → Customer Approval →
Booking Confirmation → Supplier Coordination → Trip Operations →
Payment Tracking → Trip Completion → Feedback
```

## Monorepo Layout

- `client/` — React + Vite (JavaScript), Tailwind CSS, shadcn/ui-style components, React Router, Axios, React Hook Form, Zod, Lucide React.
- `server/` — Node.js (ESM), Express.js REST API, Prisma ORM, Neon PostgreSQL, Zod request validation.
- `docs/` — Architecture and workflow documentation.

## Core Design Standards

1. **Separated Business Entities**: Each domain concept (`Lead`, `Customer`, `Traveller`, `Trip`, `TravelPackage`, `Itinerary`, `ItineraryDay`, `Quotation`, `Booking`, `Supplier`, `Reservation`, `Invoice`, `Payment`, `Expense`, `Task`, `Document`, `Feedback`, `User`, `AuditLog`) is modeled as its own PostgreSQL table in `server/prisma/schema.prisma`.
2. **UUID Primary Keys**: All business tables use UUID primary keys (`@db.Uuid`).
3. **Decimal Financial Precision**: All monetary fields use PostgreSQL `Decimal(12, 2)`, never floating-point numbers.
4. **Immutable Payments**: Every payment is recorded as an individual row in `payments` rather than overwriting balances or history.
5. **Auditability**: Every entity includes `created_at` and `updated_at` timestamps; critical actions are captured in `audit_logs`.
6. **Modular Backend**: Each feature domain has an isolated folder under `server/src/modules/` so routes, controllers, services, and Zod validators can evolve independently.
7. **Database Safety**: Connection strings live strictly in environment variables (`.env` / `.env.local`, gitignored) and are never exposed to `client/`.

## API Conventions

Base URL: `/api/v1`

- `GET /api/v1/health` — Express API liveness check.
- `GET /api/v1/health/db` — Live Neon PostgreSQL query health check.
- Planned module routers: `/auth`, `/users`, `/leads`, `/customers`, `/trips`, `/quotations`, `/bookings`, `/operations`, `/finance`.
