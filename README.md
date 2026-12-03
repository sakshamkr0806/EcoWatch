# EcoWatch

<p align="center">
  <strong>Environmental monitoring for air and water quality across India.</strong>
  <br />
  A full-stack platform for monitoring stations, environmental measurements, AQI/WQI results, alerts, and reports.
</p>

<p align="center">
  <a href="https://eco-watch-delta.vercel.app/">Live application</a>
  ·
  <a href="https://github.com/sakshamkr0806/EcoWatch">Source code</a>
  ·
  <a href="https://github.com/sakshamkr0806/EcoWatch/blob/main/docs/frontend/UI_structure.md">Frontend and API notes</a>
</p>

<p align="center">
  <a href="https://github.com/sakshamkr0806/EcoWatch/actions/workflows/ci.yml"><img src="https://github.com/sakshamkr0806/EcoWatch/actions/workflows/ci.yml/badge.svg?branch=main" alt="Frontend CI" /></a>
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22" />
  <img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License" /></a>
</p>

---

## Table of contents

- [What is EcoWatch?](#what-is-ecowatch)
- [What the platform provides](#what-the-platform-provides)
- [Application walkthrough](#application-walkthrough)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [AQI and WQI calculations](#aqi-and-wqi-calculations)
- [Roles and permissions](#roles-and-permissions)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Run the frontend in demo mode](#1-run-the-frontend-in-demo-mode)
  - [Configure and run the backend](#2-configure-and-run-the-backend)
  - [Connect the frontend to the backend](#3-connect-the-frontend-to-the-backend)
- [Environment variables](#environment-variables)
- [REST API overview](#rest-api-overview)
- [Database model](#database-model)
- [Authentication and security](#authentication-and-security)
- [Testing and quality checks](#testing-and-quality-checks)
- [Deployment](#deployment)
- [Current implementation notes](#current-implementation-notes)
- [Contributing](#contributing)
- [License](#license)

---

## What is EcoWatch?

EcoWatch is an environmental monitoring system designed to bring air-quality and water-quality information into one place. It provides a common workspace for viewing monitoring stations, examining environmental measurements, following AQI and WQI indicators, handling alerts, and preparing reports.

The project is designed around an India-wide monitoring model. A monitoring station belongs to a geographic hierarchy (country, state, and district), has coordinates and a station type, and can collect measurements for air quality, water quality, or both.

The application has two cooperating parts:

- **Frontend:** a React dashboard with visualisations, maps, forms, and a service layer. It includes a self-contained mock data mode for demonstrations.
- **Backend:** a Node.js and Express REST API backed by PostgreSQL through Prisma. It provides persisted station, user, measurement, index-result, alert, and reporting data.

> **Data note:** The built-in demo dataset is synthetic. It is intended to demonstrate the interface and workflows; it is not a live feed from government monitoring stations or physical sensors. The live application URL is a deployment of the frontend and should not be interpreted as proof that live sensor data is being collected.

## What the platform provides

### 1. Network dashboard

The dashboard brings the monitoring network together in a single overview:

- Air- and water-quality summary indicators.
- Recent AQI/WQI trends.
- Alert distribution and recent alert activity.
- A station map and station overview.
- Quick access to station, quality, measurement, alert, and report pages.

### 2. Monitoring-station management

Stations represent the physical locations where environmental observations are collected. Each station can store:

- A unique station code and display name.
- A type: `AIR`, `WATER`, or `BOTH`.
- Latitude and longitude.
- Country/state/district relationships through the database hierarchy.
- Locality, address, installation date, and operational status.
- Measurements and active operator assignments.

The frontend provides searchable and filterable station views. In the backend, station creation, editing, and deletion are restricted to administrators. Station listing and detail access are scoped according to the authenticated user's role and station assignments.

### 3. Air-quality monitoring

The air-quality workspace presents AQI information and pollutant-level measurements. The current frontend fallback calculation covers:

- PM2.5 — fine particulate matter.
- PM10 — inhalable particulate matter.
- NO₂ — nitrogen dioxide.
- SO₂ — sulphur dioxide.

The interface includes an AQI gauge, pollutant cards, sub-index visualisations, historical trends, and tabular readings.

### 4. Water-quality monitoring

The water-quality workspace presents a WQI overview and individual water parameters:

- pH.
- Dissolved oxygen (DO).
- Turbidity.
- Total dissolved solids (TDS).

The interface includes a WQI gauge, parameter cards, rating visualisations, historical trends, and tabular readings.

### 5. Measurement entry

Authorised users can submit environmental measurements against a station and parameter. The backend validates the station identifier, parameter, measurement domain, numeric value, timestamp, and source before recording a reading. Operator access is limited to stations assigned to that operator.

Measurement sources represented in the data model are `MANUAL`, `CSV`, `API`, and `SENSOR`. The presence of these source values does not, by itself, mean that a live sensor gateway or automated CSV-import pipeline is included in this repository.

### 6. Alerts

The alert workspace supports filtering and following up on alerts by severity, status, station, type, and date. The backend models alert rules and alert records, and provides acknowledgement and resolution actions for authorised users.

Supported alert severities are `LOW`, `MEDIUM`, `HIGH`, and `CRITICAL`. Alert states include `OPEN`, `ACKNOWLEDGED`, `RESOLVED`, and `SUPPRESSED`.

### 7. Reports and exports

Reports can be generated for a particular station or across all stations, over a selected time period. The backend report response can include:

- Air and water measurement summaries.
- Minimum, average, and maximum parameter values.
- AQI/WQI summaries and category counts where stored index results are available.
- Related alerts.
- Optional detailed measurement rows.

The frontend also supports CSV export and browser print-to-PDF for report output.

### 8. Demo mode

The frontend includes a mock service layer that generates 30 days of hourly sample readings. It simulates network latency and stores demo changes—such as newly added stations, submitted measurements, alert-status changes, and registered demo users—in browser `localStorage`.

This makes it possible to explore the UI without configuring PostgreSQL or starting the Express server. Demo accounts are listed in [Run the frontend in demo mode](#1-run-the-frontend-in-demo-mode).

---

## Application walkthrough

| Page | Route | What it is for |
|---|---|---|
| Login | `/login` | Sign in using a demo account or the configured authentication interface. |
| Register | `/register` | Create an account. The backend's public registration flow assigns the least-privileged `VIEWER` role. |
| Dashboard | `/` | Network KPIs, trends, alerts, station map, and station overview. |
| Stations | `/stations` | Browse stations; administrators can manage station records. |
| Air quality | `/air-quality` | AQI gauge, pollutant readings, sub-indices, and trends. |
| Water quality | `/water-quality` | WQI gauge, parameter readings, ratings, and trends. |
| Measurements | `/measurements` | Enter measurements and review recent readings. |
| Alerts | `/alerts` | Filter, acknowledge, and resolve alert records. |
| Reports | `/reports` | Generate, export, and print environmental reports. |

All application pages other than login and registration are placed behind the frontend's `ProtectedRoute`. Backend endpoints apply their own token and role checks; frontend route protection is not a substitute for server-side authorisation.

---

## Architecture

```mermaid
flowchart TD
    U[User / Browser] --> UI[React 18 + Vite application]
    UI --> C[AuthContext and DataContext]
    C --> S[Domain service modules]
    S --> M{VITE_USE_MOCKS}
    M -->|true - default| MOCK[Mock data service]
    MOCK --> LS[(Browser localStorage)]
    M -->|false| HTTP[REST API client]
    HTTP --> API[Express API /api]
    API --> SEC[Helmet, CORS, rate limits, JWT and role middleware]
    SEC --> ROUTES[Auth, stations, air, water, measurements, alerts, reports]
    ROUTES --> PRISMA[Prisma Client + PostgreSQL adapter]
    PRISMA --> DB[(PostgreSQL)]
```

### Frontend flow

1. `main.jsx` mounts the router and the application providers.
2. `AuthContext` manages the current frontend session and persists the user and token in browser storage.
3. `DataContext` shares station and alert data across pages.
4. Page components call domain-specific services rather than embedding API requests in the UI.
5. The services use either the mock implementation or the shared HTTP client, depending on `VITE_USE_MOCKS`.

### Backend flow

1. `backend/index.js` creates the Express application and configures security, CORS, JSON parsing, rate limits, routes, and error responses.
2. Protected routes validate the bearer JWT and load the current user and role assignments from PostgreSQL.
3. Route handlers validate request data and enforce role and station-assignment rules.
4. Prisma queries PostgreSQL through the PostgreSQL driver adapter.
5. Responses are returned as JSON for the frontend to display.

### Measurement flow

```mermaid
sequenceDiagram
    actor Operator
    participant UI as React UI
    participant API as Express API
    participant Auth as JWT / role middleware
    participant Service as Measurement service
    participant DB as PostgreSQL

    Operator->>UI: Submit a station measurement
    UI->>API: POST /api/measurements + Bearer token
    API->>Auth: Verify token and role
    Auth-->>API: Authenticated user and roles
    API->>Service: Validate station, parameter, value and time
    Service->>DB: Insert accepted measurement
    DB-->>Service: Stored measurement
    Service-->>API: Measurement result
    API-->>UI: JSON response
    UI-->>Operator: Show result / refresh readings
```

---

## Technology stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend framework | React 18 | Component-based user interface. |
| Frontend language | JavaScript / JSX | Application and component code; no TypeScript. |
| Build tooling | Vite 5 | Local development server and production build. |
| Routing | React Router v6 | Client-side navigation and protected routes. |
| Charts | Recharts 2 | Trend, bar, and donut charts. |
| Styling | Plain CSS | Shared design tokens and page/component styles. |
| Maps | Inline SVG | Lightweight station map without a third-party map key. |
| Backend runtime | Node.js | JavaScript server runtime. |
| Backend framework | Express 4 | REST API and routing. |
| ORM | Prisma 6 | Database schema, queries, and migrations. |
| Database | PostgreSQL | Persistent application data. |
| Database driver | `pg` + `@prisma/adapter-pg` | PostgreSQL connectivity. |
| Authentication | JSON Web Tokens, bcryptjs, Google Auth Library | API sessions, password hashing, and Google ID-token verification. |
| API security | Helmet, CORS, express-rate-limit | HTTP security headers, origin restrictions, and request limiting. |
| Backend testing | Node.js assertions, Supertest, mocked Prisma | Route and security tests. |
| Hosting | Vercel (frontend configuration) | Static frontend build and SPA routing. |

---

## AQI and WQI calculations

EcoWatch uses two quality indicators to make environmental readings easier to interpret. The frontend contains calculation helpers for demo/display fallback; the database also has structures for versioned index methods and persisted index results.

### Air Quality Index (AQI)

The frontend helper in [`frontend/src/utils/aqi.js`](frontend/src/utils/aqi.js) follows a simplified CPCB-style sub-index approach:

1. Convert each supported pollutant concentration into a sub-index between 0 and 500 using its configured concentration breakpoints.
2. Use the highest pollutant sub-index as the overall AQI.
3. Map the resulting value to a descriptive category and guidance text.

The current frontend fallback covers PM2.5, PM10, NO₂, and SO₂. It should not be mistaken for a complete implementation of every pollutant or every official reporting requirement.

### Water Quality Index (WQI)

The frontend helper in [`frontend/src/utils/wqi.js`](frontend/src/utils/wqi.js) uses a simplified weighted score. Each available parameter is scored from 0 to 100, then combined using these weights:

| Parameter | Weight |
|---|---:|
| pH | 0.20 |
| Dissolved oxygen | 0.30 |
| Turbidity | 0.25 |
| TDS | 0.25 |

The weighted result is mapped to a WQI category. Missing parameter values are excluded from the weighted calculation and the remaining weights are re-normalised.

### Important interpretation note

These frontend calculations are simplified application helpers. They are useful for demonstrating the product workflow, but they are not a substitute for a formally adopted regulatory methodology, laboratory analysis, calibrated instruments, or official environmental data. For connected API data, the frontend service layer is designed to display the index values returned by the backend. The backend schema stores method versions, AQI breakpoints, WQI parameter configurations, and calculated `IndexResult` records.

---

## Roles and permissions

The system defines three roles: `ADMIN`, `OPERATOR`, and `VIEWER`.

| Capability | Admin | Operator | Viewer |
|---|:---:|:---:|:---:|
| View network-wide stations | Yes | Assigned stations | Limited by current API access rules |
| Create, update, or delete stations | Yes | No | No |
| Submit measurements | Yes | Assigned stations | No |
| View air/water API summaries and histories | Yes | Assigned stations | Not currently granted by those API routes |
| View and update alerts | Yes | Assigned stations | No |
| Generate backend reports | Yes | Yes | No |
| Public self-registration | Not a separate public privilege | Not a separate public privilege | Yes; registration assigns `VIEWER` |

The mock frontend offers demo accounts for all three roles and demonstrates a read-only Viewer experience. The backend's current route guards are stricter: the air, water, measurement, alert, and report endpoints require `ADMIN` or `OPERATOR`. Treat the Viewer experience as a frontend demo capability until backend Viewer read permissions are explicitly implemented.

Operators are scoped to stations with an active `StationAssignment`. Administrators have network-wide station access and can create, update, and delete station records.

---

## Repository structure

```text
EcoWatch/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Frontend install and production-build check
├── backend/
│   ├── config/
│   │   └── index.js               # Prisma PostgreSQL client
│   ├── middleware/
│   │   └── auth.js                # JWT authentication and role checks
│   ├── prisma/
│   │   ├── migrations/            # Versioned database migrations
│   │   ├── schema.prisma          # PostgreSQL data model
│   │   └── seed.js                # Seeds role definitions
│   ├── routes/
│   │   ├── auth.js                # Register, login, Google sign-in
│   │   ├── stations.js            # Monitoring-station endpoints
│   │   ├── air.js                 # Air-quality endpoints
│   │   ├── water.js               # Water-quality endpoints
│   │   ├── measurementRouteFactory.js
│   │   ├── measurements.js        # General measurement endpoints
│   │   ├── alerts.js              # Alert listing and status transitions
│   │   └── reports.js             # Report generation
│   ├── services/
│   │   └── measurementSubmission.js
│   ├── tests/                     # Auth, alerts, measurements, reports,
│   │                              # stations, summaries, and security tests
│   ├── index.js                   # Express app and server entry point
│   └── package.json
├── database/                     # Database design and supporting assets
├── docs/
│   └── frontend/
│       └── UI_structure.md        # Routes, UI structure, data flow and API notes
├── frontend/
│   ├── public/                    # Static assets
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/            # Cards, gauges, badges, modals, icons, etc.
│   │   │   ├── charts/            # Recharts visualisation components
│   │   │   ├── forms/             # Station and measurement forms
│   │   │   ├── layout/            # Sidebar, topbar, page layout, route guard
│   │   │   └── maps/              # SVG station map
│   │   ├── context/               # AuthContext and DataContext
│   │   ├── hooks/                 # Reusable data hook(s)
│   │   ├── pages/                 # Login, dashboard, stations, AQI/WQI, etc.
│   │   ├── services/              # HTTP client, domain APIs, mock backend
│   │   ├── styles/                # Variables, global, layout and page styles
│   │   ├── utils/                 # AQI/WQI, validation, formatting, CSV helpers
│   │   ├── App.jsx                # Route definitions
│   │   └── main.jsx               # React entry point and providers
│   ├── .env.example               # Frontend environment template
│   ├── package.json
│   └── vite.config.js
├── .editorconfig
├── .gitignore
├── .nvmrc                         # Node.js major version 22
├── LICENSE                        # MIT
├── README.md
└── vercel.json                    # Vercel frontend build and SPA rewrite config
```

---

## Getting started

The quickest way to explore EcoWatch is to run the frontend in demo mode. This requires only Node.js and npm. To work on persistent data and the REST API, start the backend and configure PostgreSQL as well.

### Prerequisites

- Node.js **22.x** is recommended (the repository's `.nvmrc` selects 22).
- npm.
- PostgreSQL for backend development.
- A Google OAuth 2.0 Web Client ID only when testing the Google Identity Services interface.

The backend package declares support for Node.js `^20.19.0 || >=22.12.0`.

### 1. Run the frontend in demo mode

```bash
git clone https://github.com/sakshamkr0806/EcoWatch.git
cd EcoWatch/frontend
npm ci
cp .env.example .env
npm run dev
```

Open **http://localhost:3000**.

The committed frontend environment template enables mock mode by default:

```dotenv
VITE_API_URL=http://localhost:3001/api
VITE_USE_MOCKS=true
```

When `VITE_USE_MOCKS` is `true` (or omitted), the UI uses the built-in mock service and does not require the Express server or PostgreSQL database.

#### Demo accounts

The following accounts are part of the frontend mock service. Select a demo account on the login page to auto-fill its credentials.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@ems.io` | `admin123` |
| Operator | `operator@ems.io` | `operator123` |
| Viewer | `viewer@ems.io` | `viewer123` |

> These are public demo credentials backed by local mock data. They are not production accounts, do not authenticate against PostgreSQL, and must never be reused for a real deployment.

### 2. Configure and run the backend

Move into the backend directory and install its dependencies:

```bash
cd ../backend
npm install
```

Create a file named `backend/.env` with the values for your PostgreSQL instance and application secrets:

```dotenv
# PostgreSQL connection used by the Prisma runtime
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"

# Direct PostgreSQL connection used by Prisma CLI migrations
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"

# Use a long, random secret. Production requires at least 32 UTF-8 bytes.
JWT_SECRET="replace-with-a-long-random-secret-of-at-least-32-bytes"

# Exact browser origin(s), comma-separated. Do not use a wildcard.
CORS_ORIGIN="http://localhost:3000"

# Optional: required for the Google ID-token endpoint
GOOGLE_CLIENT_ID="your-google-web-client-id.apps.googleusercontent.com"

NODE_ENV="development"
PORT=3001
```

Replace the database URLs and secrets with your own values. For hosted PostgreSQL providers such as Neon, use the connection strings supplied by your database provider. Keep `.env` files out of version control.

Generate Prisma Client, apply the checked-in migrations, seed the role definitions, and start the API:

```bash
npm run prisma:generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

The API listens on **http://localhost:3001** by default. Confirm that it is responding:

```bash
curl http://localhost:3001/api/health
```

Expected response:

```json
{ "status": "ok" }
```

The `db:seed` script creates the `ADMIN`, `OPERATOR`, and `VIEWER` role definitions. It does **not** create demo users, monitoring stations, districts, parameters, units, measurements, or live sensor feeds. Those records must be provisioned separately (for example, through your own seed/import process or application workflows) before the real-data screens can show a populated network.

For local schema development, use Prisma's development migration workflow (`npx prisma migrate dev`) rather than changing an already-deployed database directly.

### 3. Connect the frontend to the backend

Edit `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:3001/api
VITE_USE_MOCKS=false

# Optional; needed for the Google Identity Services button
VITE_GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
```

Restart the Vite development server after changing environment variables:

```bash
cd ../frontend
npm run dev
```

The domain service modules switch from mock functions to the Express API when `VITE_USE_MOCKS=false`.

> **Integration status:** The real API service calls are present, but the current frontend/backend authentication response contracts need to be aligned before treating real-API login and registration as a completed end-to-end flow. See [Current implementation notes](#current-implementation-notes) before testing this mode.

---

## Environment variables

### Frontend (`frontend/.env`)

| Variable | Required? | Purpose | Example |
|---|---|---|---|
| `VITE_API_URL` | For real API mode | Base URL of the Express API, including `/api`. | `http://localhost:3001/api` |
| `VITE_USE_MOCKS` | No | Uses mock services unless the value is exactly `false`. | `true` or `false` |
| `VITE_GOOGLE_CLIENT_ID` | For Google button | Google Identity Services Web Client ID. | `...apps.googleusercontent.com` |

Vite exposes `VITE_` variables to browser code. Do not put private secrets in frontend environment variables.

### Backend (`backend/.env`)

| Variable | Required? | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string used by the Prisma runtime. |
| `DIRECT_URL` | Yes for the Prisma schema CLI connection | Direct PostgreSQL connection string for migrations. |
| `JWT_SECRET` | Yes | Signs and verifies EcoWatch API JWTs. Must be at least 32 UTF-8 bytes in production. |
| `CORS_ORIGIN` | Yes in production | Exact allowed frontend origin(s), separated by commas. |
| `GOOGLE_CLIENT_ID` | For Google sign-in | Expected audience when verifying Google ID tokens. |
| `NODE_ENV` | No | Runtime environment; use `production` when deployed. |
| `PORT` | No | HTTP listening port; defaults to `3001`. |

In development, the backend falls back to `http://localhost:3000` and `http://127.0.0.1:3000` if `CORS_ORIGIN` is not set. Production startup requires explicit allowed origins and rejects wildcard origins.

---

## REST API overview

All API routes are prefixed with `/api`. Except for the health check and authentication endpoints, the routes below require an EcoWatch bearer token. Domain routes also apply role and station-assignment rules.

### Health

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/health` | Check API availability. | Public |

### Authentication

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register with name, email, and password. The backend assigns `VIEWER`. | Public |
| `POST` | `/api/auth/login` | Authenticate with email and password and receive an EcoWatch JWT. | Public |
| `POST` | `/api/auth/google` | Verify a Google ID token and start an EcoWatch session. | Public; integration currently needs validation |

### Monitoring stations

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/stations` | List stations; supports pagination and type/status filters. | Authenticated; scoped by assignment for non-admin users |
| `GET` | `/api/stations/:id` | Retrieve a station. | Admin or assigned user |
| `POST` | `/api/stations` | Create a station and optionally assign an operator. | Admin |
| `PATCH` | `/api/stations/:id` | Update station details. | Admin |
| `DELETE` | `/api/stations/:id` | Delete a station if database relationships permit it. | Admin |

The station list defaults to page `1` and `20` records per page; the API allows a maximum page size of `100`. Supported station types are `AIR`, `WATER`, and `BOTH`.

### Air and water quality

The air and water routers share a common measurement-route implementation.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/air/summary` | Latest station values and a 24-hour city trend for air quality. | Admin or Operator |
| `GET` | `/api/air/latest?stationId=:id` | Latest air readings and associated stored AQI result, where available. | Admin or assigned Operator |
| `GET` | `/api/air/history?stationId=:id&hours=:n` | Historical air readings. | Admin or assigned Operator |
| `GET` | `/api/air/stations/:stationId` | Paged air measurements for a station. | Admin or assigned Operator |
| `GET` | `/api/air/stations/:stationId/latest` | Latest air measurement snapshot for a station. | Admin or assigned Operator |
| `POST` | `/api/air/stations/:stationId` | Submit an air-domain measurement. | Admin or assigned Operator |
| `GET` | `/api/water/summary` | Latest station values and a 24-hour city trend for water quality. | Admin or Operator |
| `GET` | `/api/water/latest?stationId=:id` | Latest water readings and associated stored WQI result, where available. | Admin or assigned Operator |
| `GET` | `/api/water/history?stationId=:id&hours=:n` | Historical water readings. | Admin or assigned Operator |
| `GET` | `/api/water/stations/:stationId` | Paged water measurements for a station. | Admin or assigned Operator |
| `GET` | `/api/water/stations/:stationId/latest` | Latest water measurement snapshot for a station. | Admin or assigned Operator |
| `POST` | `/api/water/stations/:stationId` | Submit a water-domain measurement. | Admin or assigned Operator |

### Measurements

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/measurements/recent?limit=:n` | Retrieve recent accepted measurements. | Admin or Operator |
| `POST` | `/api/measurements` | Submit a measurement with station, parameter, value, timestamp, and source. | Admin or Operator |

### Alerts

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/alerts` | List alerts with pagination and optional filters. | Admin or Operator |
| `GET` | `/api/alerts/:id` | Retrieve one alert. | Admin or assigned Operator |
| `PATCH` | `/api/alerts/:id/status` | Change an alert to `ACKNOWLEDGED` or `RESOLVED`. | Admin or assigned Operator |

The alert list supports `page`, `limit`, `severity`, `status`, `stationId`, `type`, `from`, and `to` query parameters. Operators only see alerts associated with their active station assignments.

### Reports

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `POST` | `/api/reports` | Generate a report. | Admin or Operator |
| `POST` | `/api/reports/generate` | Alias for report generation. | Admin or Operator |

A report request can include `stationId` (`ALL` or a station UUID), `domain` (`AIR` or `WATER`), `hours`, or a `from`/`to` date range. Set `detailed: true` to include detailed measurement rows.

Example:

```bash
curl -X POST http://localhost:3001/api/reports \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ECOWATCH_TOKEN" \
  -d '{"stationId":"ALL","hours":168,"detailed":false}'
```

For exact request validation and response fields, refer to the route implementation in [`backend/routes`](backend/routes) and the frontend endpoint notes in [`docs/frontend/UI_structure.md`](docs/frontend/UI_structure.md).

---

## Database model

The Prisma schema is the authoritative description of the PostgreSQL relational model: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma).

The model is organised around these groups:

| Area | Main models | Responsibility |
|---|---|---|
| Geography | `country`, `State`, `district` | Represents the geographic hierarchy for monitoring locations. |
| Stations | `monitoringstation`, `StationAssignment` | Defines monitoring locations, coordinates, station type, status, and operator assignments. |
| Parameters and units | `parameter`, `unit` | Defines measured environmental parameters and their units. |
| Users and access | `User`, `Role`, `UserRoles`, `oauthaccount` | Stores accounts, role assignments, and provider-account links. |
| AQI/WQI methods | `IndexMethodVersion`, `aqibreakpoint`, `WQIParameterConfig`, `IndexCategoryThreshold` | Stores versioned method metadata, AQI concentration breakpoints, WQI weights/ideal values, and category thresholds. |
| Measurements | `measurement`, `MeasurementBatch` | Stores environmental readings, provenance, validation state, and batch metadata. |
| Index results | `IndexResult`, `IndexResultMeasurement`, `WQIParameterConfigResult` | Stores computed index results and the measurements/configurations associated with them. |
| Alerts | `alertRule`, `Alert` | Stores alert rules, severity, lifecycle status, and links to stations/readings/index results. |
| Auditing | `AuditLog` | Records actions and optional before/after JSON values. |

The schema uses PostgreSQL and Prisma relations, UUID primary keys, unique constraints, and enums for controlled values such as station type, role, measurement source, validation status, and alert status.

### Important distinction: data model vs. running services

Some database concepts are prepared for future or extended workflows. For example, the schema includes measurement-batch metadata and sensor/API source values, but the current Express route list does not expose a complete bulk-import pipeline, message broker, or live sensor ingestion service. Likewise, the schema stores index results and method configuration; the presence of those tables does not mean a scheduled index-calculation worker is running.

---

## Authentication and security

### Password-based authentication

- Registration validates the email and password, normalises email addresses, and hashes passwords with `bcryptjs`.
- Passwords must be at least eight characters, contain a non-whitespace character, and fit within bcrypt's 72-byte input limit.
- Public self-registration assigns the `VIEWER` role; elevated roles must be assigned through an administrative process.
- Login issues an EcoWatch JWT signed with `HS256`, with a seven-day lifetime.
- Protected routes read the JWT from the `Authorization: Bearer <token>` header and reload the user's active role assignments from the database.

### Google Identity Services

The frontend has a Google Identity Services button and the backend exposes `POST /api/auth/google`. The intended flow is:

1. Google Identity Services returns an ID token in the browser.
2. The frontend sends that token to the EcoWatch backend as `idToken`.
3. The backend verifies the token using `google-auth-library`, checking the configured audience, issuer, expiry, and verified email claim.
4. EcoWatch looks up or creates the linked account and issues its own EcoWatch JWT.
5. The frontend should retain the EcoWatch JWT for subsequent API requests—not use the Google ID token as the application's API session token.

The Google client ID must match between `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID`.

### API protections

The Express application currently includes:

- Helmet security headers.
- An allow-list based CORS policy; production requires exact origins and does not accept `*`.
- Rate limits for login and registration, plus a general API limit.
- A 100 KB JSON request-body limit.
- Centralised handling for malformed JSON, oversized payloads, CORS errors, missing routes, and unexpected server errors.
- JWT verification and database-backed role checks on protected endpoints.
- Operator-to-station assignment checks for station-specific operations.
- A production startup check requiring a sufficiently long JWT secret.

Never commit credentials, database connection strings, Google client secrets, or production JWT secrets. Do not use the mock demo credentials in a deployed environment.

---

## Testing and quality checks

### Frontend

Run the production build:

```bash
cd frontend
npm ci
npm run build
```

Preview the built application locally:

```bash
npm run preview
```

### Backend

Run the backend test suite:

```bash
cd backend
npm install
npm test
```

The test command executes the auth, alerts, measurements, reports, stations, summary, and security test files.

Other available backend scripts:

```bash
npm run prisma:validate
npm run prisma:format
npm run prisma:generate
npm run db:seed
npm run build
```

`npm run build` currently generates Prisma Client; it is not a separate JavaScript compilation step.

### Continuous integration

The GitHub Actions workflow runs on pushes to `main` and pull requests targeting `main`. It installs frontend dependencies with `npm ci` and runs the Vite production build. The current workflow does not run the backend test suite.

---

## Deployment

### Frontend on Vercel

The repository includes [`vercel.json`](vercel.json), which configures the frontend deployment:

- Framework: Vite.
- Install command: `npm ci --prefix frontend`.
- Build command: `npm run build --prefix frontend`.
- Output directory: `frontend/dist`.
- Rewrite: all application paths are routed to `/index.html` for React Router.

The current live frontend is available at **https://eco-watch-delta.vercel.app/**.

When deploying with the real API, set the Vercel environment variables:

```dotenv
VITE_API_URL=https://YOUR_BACKEND_HOST/api
VITE_USE_MOCKS=false
VITE_GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID
```

Set the backend's `CORS_ORIGIN` to the exact deployed frontend origin, for example `https://eco-watch-delta.vercel.app`, and configure its database and JWT secrets in the backend hosting provider. The Vercel configuration in this repository builds the frontend; it does not deploy the Express API or PostgreSQL database.

---

## Current implementation notes

This section intentionally distinguishes what is present in the code from what should be considered complete for a real deployment.

1. **Mock mode is the ready-to-run demonstration path.** It uses generated browser-side data and mock tokens. It is not connected to a real monitoring network or PostgreSQL.
2. **Real API calls are represented in the frontend service modules.** Set `VITE_USE_MOCKS=false` only when the backend, database reference data, CORS, and authentication contracts have all been configured and tested together.
3. **Authentication response shape needs alignment.** The frontend `AuthContext` currently consumes an object shaped like `{ user, token }`, while the backend auth handlers currently return the public user fields at the response root alongside `token`. Adapt the frontend service or standardise the backend response before relying on real password or Google login from the UI.
4. **Google sign-in needs an end-to-end integration pass.** The UI and verification endpoint are present, but the current backend Google-account lookup/creation path should be corrected and tested against the actual Prisma schema before being described as production-ready.
5. **Viewer API permissions are incomplete compared with the mock UI.** Public backend registration creates a Viewer, but several quality, alert, measurement, and report routes currently require Admin or Operator.
6. **Reference data must be provisioned.** The backend seed script creates role definitions only. A real deployment also needs appropriate geographic records, stations, parameters, units, method configuration, and environmental measurements.
7. **No live ingestion worker is configured here.** The database can represent different measurement sources and batches, but the repository's current route set is a REST application rather than a complete sensor/IoT streaming platform.
8. **Automated alert generation should not be assumed.** Alert rules and alert records are modelled and the API supports alert workflows; a continuously running rule-evaluation scheduler is not part of the current server entry point.

These are useful integration tasks for contributors and should be revisited as the backend and frontend contracts evolve.

---

## Contributing

Contributions are welcome. A simple workflow is:

1. Fork the repository.
2. Create a focused branch from `main`.
3. Make one logically scoped change.
4. Run the relevant frontend build and/or backend tests.
5. Commit with a descriptive message and open a pull request.

For changes that affect API contracts, update both the backend route and its frontend service, and keep [`docs/frontend/UI_structure.md`](docs/frontend/UI_structure.md) and this README in sync.

For schema changes, update the Prisma schema and add a migration rather than editing a deployed database manually.

## License

EcoWatch is released under the [MIT License](LICENSE).

---

<p align="center">
  <strong>EcoWatch</strong> — making environmental information easier to monitor, understand, and act on.
</p>
