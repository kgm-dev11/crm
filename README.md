# PV Holidays & Trips — Travel & Tourism CRM

Production-ready foundation for the **PV Holidays & Trips** Travel & Tourism CRM. Built as a clean npm workspaces monorepo with separate `client/` (React + Vite) and `server/` (Express + Prisma + Neon PostgreSQL) applications.

## Tech Stack

- **Frontend (`client/`)**: React 19, Vite, JavaScript, Tailwind CSS, shadcn/ui-style components, React Router, Axios, React Hook Form, Zod, Lucide React
- **Backend (`server/`)**: Node.js (ESM), Express.js, REST API, Prisma ORM, Zod, Helmet, CORS, Morgan
- **Database**: Neon PostgreSQL (`production` branch provisioned via Neon CLI)

## Project Structure

```text
pv-holidays-crm/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # ui/, common/, layout/
│   │   ├── data/            # Demo preview data for initial dashboard shell
│   │   ├── hooks/           # Custom hooks (e.g. useHealthStatus)
│   │   ├── layouts/         # AppLayout shell
│   │   ├── lib/             # Utilities (cn, formatCurrency)
│   │   ├── pages/           # Dashboard & planned CRM module pages
│   │   ├── routes/          # Navigation config & AppRoutes
│   │   └── services/        # Axios API client & service modules
│   └── package.json
├── server/                  # Express + Prisma backend
│   ├── prisma/
│   │   └── schema.prisma    # Normalized travel CRM schema (UUID + Decimal)
│   ├── src/
│   │   ├── config/          # Env loader & Prisma singleton
│   │   ├── middleware/      # Error handler, 404, logger, Zod validator
│   │   ├── modules/         # Modular API routes (health + planned stubs)
│   │   ├── utils/           # ApiError, asyncHandler, moduleStub
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # HTTP server & graceful shutdown
│   └── package.json
├── docs/
│   └── ARCHITECTURE.md      # Workflow & engineering standards
├── .env.example             # Placeholder environment variables
├── .gitignore
└── package.json             # Root npm workspace scripts
```

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Neon PostgreSQL

Ensure the Neon CLI is installed and authenticated:

```bash
npm i -g neon@latest
neon login
```

Initialize and deploy the Neon project configuration from the repository root:

```bash
neon init -y --org-id org-nameless-mountain-71838395 --project-id still-waterfall-27937602 --branch production --services postgres
neon deploy
```

`neon deploy` provisions the services declared in `neon.ts` and writes environment variables (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`) to `.env.local` or `.env` (gitignored).

### 3. Generate & Validate Prisma Client

```bash
npm run prisma:validate
npm run prisma:generate
```

### 4. Run Development Servers

Start both Express API (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`):

```bash
npm run dev
```

Or run them individually:

```bash
npm run dev:server
npm run dev:client
```

Vite automatically proxies `/api/*` requests to `http://localhost:5000`.

### 5. Build Frontend for Production

```bash
npm run build
```

## Health Check Endpoints

- `GET http://localhost:5000/api/v1/health` — API server status
- `GET http://localhost:5000/api/v1/health/db` — Live Neon PostgreSQL query verification

## Environment Variables

Copy `.env.example` to `.env` if you are configuring values manually. Never commit `.env` or `.env.local` files to version control.
