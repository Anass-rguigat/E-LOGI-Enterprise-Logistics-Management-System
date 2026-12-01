# E-LOGI

**E-LOGI** is an enterprise logistics management system that connects warehouse operations, transport execution, equipment, people, and official documents in one platform.

It is built for organisations that need real-time operational control — from goods reception to delivery proof — with clear roles, auditability, and printable documents for the field.

Stack: **React (Vite) + Spring Boot 4 + PostgreSQL 16**, cookie JWT auth, Flyway migrations, Docker Compose.

---

## System presentation

### What the system is

E-LOGI is an integrated **WMS + TMS + documents** platform:

| Domain | Purpose |
|--------|---------|
| **Warehouse (WMS)** | Receive, store, move, count, and pick stock with tasks and inventory visibility |
| **Transport (TMS)** | Plan and run trips, shipments, loading, returns, incidents, and live fleet tracking |
| **Equipment** | Register assets, follow maintenance, and track usage |
| **Logistics documents** | Generate professional printable PDFs (reception notes, delivery notes, POD, etc.) |
| **Organisation & security** | Users, roles, permissions, MFA, invitations, and audit trail |
| **HR / attendance** | People and attendance workflows linked to the same organisation |

### Who it is for

- **Warehouse operators** — receptions, movements, counts, tasks, equipment
- **Transport planners & dispatchers** — requests, planning, trips, loading, incidents
- **Drivers** — live GPS sharing from the browser during trips
- **Managers / supervisors** — live map, alerts, document validation & archive
- **Admins** — users, roles, organisation settings, security

### End-to-end flow (how the system works)

```text
Inbound goods  →  Warehouse ops  →  Transport planning  →  Live trip  →  Delivery / POD
     │                  │                  │                  │              │
  Receptions        Stock & tasks      Requests / trips   Driver GPS    Documents
  Discrepancies     Equipment          Loading plans      Map & alerts  Sign / archive
```

1. **Inbound** — create receptions, record lines and discrepancies, generate a goods-reception PDF.
2. **Warehouse** — manage inventory balances, lots/serials, internal movements, counts, and warehouse tasks.
3. **Outbound / transport** — create transport requests, plan trips and loading, assign vehicles and drivers.
4. **On the road** — drivers share live GPS; managers follow vehicles on the tracking map with status and alerts.
5. **Proof & compliance** — generate delivery notes / POD / trip sheets, validate, sign, archive versions.

### Module overview

#### 1. Security & access

- Cookie-based JWT sessions (HttpOnly) with CSRF protection
- Roles and fine-grained permissions
- Invitations, email verification, password reset (Mailpit in local/dev)
- Optional MFA (TOTP)
- Locked bootstrap **SUPER_ADMIN** managed from environment variables
- Security audit logs

#### 2. Warehouse & inventory

- Products, warehouses, stock balances, lots, serials
- Receptions and expected arrivals
- Warehouse movements (transfer, adjustment, picking, packing, …)
- Inventory counts and warehouse tasks (including task dashboard)
- Stock history, alerts, and valuation views

#### 3. Equipment management

- Equipment registry
- Maintenance tracking
- Usage follow-up for operational assets

#### 4. Transport management (TMS)

- Transport requests and planning
- Trips, shipments, loading plans / dispatch
- Returns and transport incidents
- Delayed alerts and history
- **Live tracking** — driver browser GPS → managers’ map (WebSocket), with tracking quality indicators
- Public tracking links when enabled

#### 5. Logistics documents

- Generate official PDFs from real operations (reception, movement, trip, shipment, …)
- Numbering, versioning, search, and status workflow: issued → validated → signed → archived
- Professional layout: organisation letterhead/logo, info strip, tables, signature blocks
- Authenticated download for operators (no raw UUID/JSON-facing UX)

#### 6. People (HR / attendance)

- Organisation-scoped people management
- Attendance and related workflows

### UX principles (product)

- Operator-first screens: human labels, selects for source records, no raw UUIDs or JSON dumps in daily UI
- Light mode operational UI
- Documents designed as printable business artefacts, not debug exports
- Live tracking states that communicate GPS quality (precise / approximate / unreliable) instead of failing silently

### Demo / review path (suggested)

After login as bootstrap admin:

1. Open **Dashboard**, then **Inventory → Receptions** — create or open a reception.
2. Open **Logistics documents** — generate a *Bon de réception*, download the PDF.
3. Open **TMS / Logistics** — requests, planning, trips.
4. Open **Tracking** — follow live vehicles; use the driver live page to share GPS.
5. Open **Equipment** — registry and maintenance.
6. Open **Users / Roles** — review IAM and permissions.

---

## Features (technical summary)

- **Auth / IAM** — users, roles, permissions, invitations, MFA, audit
- **Warehouse** — products, inventory, receptions, movements, counts, tasks
- **TMS** — transport requests, trips, shipments, loading plans, incidents, live driver GPS
- **Equipment** — registry, maintenance, usage
- **Logistics documents** — generate / version / validate / sign / archive printable PDFs
- **HR / attendance** — organisation people workflows

## Prerequisites

- Docker + Docker Compose **or**
- Java **21**, Maven **3.9+**, Node.js **20+**, PostgreSQL **16**

## Quick start (Docker)

```bash
cp .env.example .env
# Set strong passwords for Postgres roles and BOOTSTRAP_ADMIN_* credentials

docker compose --profile react up --build
```

| Service   | URL |
|-----------|-----|
| React app | http://localhost:5173 |
| API       | http://localhost:8080 |
| Health    | http://localhost:8080/actuator/health |
| Mailpit   | http://localhost:8026 |

Default bootstrap admin (change in `.env` before first boot):

- Email: `admin@elogi.local`
- Password: value of `BOOTSTRAP_ADMIN_PASSWORD`

The bootstrap **SUPER_ADMIN** is env-managed and locked in the UI (email / password / roles). Update credentials via `.env` and restart the backend.

## Local development

### 1. Environment

```bash
cp .env.example .env
cp frontend/react-app/.env.example frontend/react-app/.env
```

Never commit `.env` files. Only `.env.example` files belong in git.

### 2. Database

Start Postgres (Compose DB only is enough):

```bash
docker compose up -d db mailpit
```

### 3. Backend

```bash
cd backend
mvn -Dmaven.test.skip=true spring-boot:run
# or: mvn -Dmaven.test.skip=true package && java -jar target/application-0.1.0-SNAPSHOT.jar
```

API base: `http://localhost:8080/api/v1`

### 4. Frontend

```bash
cd frontend/react-app
npm install
npm run dev
```

App: http://localhost:5173 — `VITE_API_BASE_URL` must point at the API (default `http://localhost:8080`).

## Auth notes

- Access token TTL: **30 minutes**
- Refresh token TTL: **30 days**
- Cookie JWT (HttpOnly) + CSRF via `GET /api/v1/auth/csrf`
- After changing session TTL config, log in again so cookie Max-Age updates

## Project layout

```text
├── backend/                 Spring Boot API (Java 21)
├── frontend/react-app/      React + Vite + Tailwind SPA
├── docker/                  Postgres init scripts
├── infrastructure/          Optional Compose notes
├── docker-compose.yml
├── .env.example             Safe template (copy to .env)
└── README.md
```

## Scripts (frontend)

```bash
cd frontend/react-app
npm run dev      # Vite dev server
npm run build    # production build
npm run test:ci  # Vitest
npm run lint     # oxlint
```

## Security checklist before push

- [ ] `.env` and `frontend/react-app/.env` are **not** staged
- [ ] No real passwords / KEKs / API keys in committed files
- [ ] `backend/target/`, `node_modules/`, `.data/`, `.tools/` are ignored
- [ ] Rotate any credentials that were ever used only in local `.env`

## License

Private / proprietary unless otherwise stated by the repository owner.
