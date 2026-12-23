# HealthTokenVault

## 1. Project Overview & Problem Statement

HealthTokenVault is a MERN-based queue management system for a single hospital with multiple departments and counters. It replaces unmanaged physical or verbal waiting with a unified FIFO queue shared by online patients and reception-generated walk-in tickets.

The system provides role-specific tools for generating tokens, calling and serving patients, recording no-shows and recalls, tracking live status, viewing audit history, and monitoring operational analytics.

**Scope boundary:** HealthTokenVault manages administrative waiting lists. It is not medical triage and does not replace emergency clinical procedures or medical judgment. Priority overrides must never replace established clinical processes.

## 2. Key Features & Role Matrix

| Capability | PATIENT | RECEPTIONIST | STAFF | ADMIN | Public `/display` |
|---|---:|---:|---:|---:|---:|
| Register/login and receive a JWT | Yes | Yes | Yes | Yes | No |
| Join a department and track a personal ticket | Yes | No | No | No | No |
| Generate walk-in tickets and print them | No | Yes | No | No | No |
| Search, filter, cancel permitted tickets, and view audit history | Limited own ticket | Yes | Yes | Yes | No |
| Call next, start, complete, no-show, and recall tickets | No | No | Assigned counter | No | No |
| Publicly display safe token/counter status | No | No | No | No | Yes |
| Manage departments, counters, and staff | No | No | No | Yes | No |
| View queue analytics and counter performance | No | No | No | Yes | No |
| Receive in-app and opt-in browser alerts | Yes | No | No | No | No |

Implemented patient features include ticket creation, private ticket tracking, cancellation before a ticket is called, recalled/no-show guidance, notification history, and browser notification opt-in. Reception features include department filtering, status filtering, cancellation, printing, and ticket history. Staff features include counter availability, active-patient actions, grace-period countdown, recall controls, and today's no-show queue. Admin features include department/counter/staff management and Recharts analytics.

## 3. System Architecture & Tech Stack

**Frontend**

- React 18 and React Router
- Vite
- Tailwind CSS
- Axios
- Socket.IO Client
- Recharts
- Lucide React

**Backend**

- Node.js and Express.js
- ES modules
- MongoDB and Mongoose
- JWT bearer authentication
- bcryptjs
- Zod request validation
- Helmet and CORS
- Socket.IO
- express-rate-limit

**Testing**

- Vitest
- Supertest
- Isolated `healthtokenvault_test` MongoDB database

MongoDB is the single source of truth. Socket.IO events are notifications after committed database changes, not authoritative state. The backend exposes `/api/v1`; the frontend joins room-specific `department:*`, `counter:*`, `ticket:*`, and `display:public` channels where implemented.

## 4. Database Schema & Concurrency Design

HealthTokenVault uses seven Mongoose models:

| Model | Main responsibilities |
|---|---|
| `User` | Authentication identity, role, profile fields, password hash, active state |
| `Department` | Department code/name, service time, no-show grace, hours, and accepting/active flags |
| `Counter` | Counter number/name, department, assigned staff, active/availability state |
| `Ticket` | Daily token number/sequence, patient reference, department/counter, status, timestamps, and wait estimate |
| `QueueSequence` | Atomic per-department/per-day sequence counter |
| `Notification` | In-app, simulated SMS, and notification metadata for ticket events |
| `QueueEvent` | Immutable transition audit records: previous/new status, actor, counter, remarks, timestamp |

Daily queue ordering is maintained by `departmentId + queueDate + sequenceNumber`. `QueueSequence.findOneAndUpdate` uses `$inc` with upsert to allocate unique daily ticket numbers.

`callNextPatient` uses an atomic `Ticket.findOneAndUpdate` matching `WAITING` and sorted by `sequenceNumber: 1`, while an independent busy-ticket check prevents a counter from claiming while it already has a `CALLED`, `RECALLED`, or `SERVING` ticket. MongoDB's atomic update prevents simultaneous counters from claiming the same FIFO ticket.

Every lifecycle mutation adds a `QueueEvent` so recalls, no-shows, cancellation, completion, calls, and serving changes remain auditable. Notification failures are caught after committed queue transitions and do not reverse the queue state.

## 5. API Reference Summary

All API paths below are relative to `/api/v1`. Standard responses use `{ success, message, data }`; protected routes require `Authorization: Bearer <token>`.

### Health and authentication

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | API health |
| `POST` | `/auth/register` | Public | Register a patient |
| `POST` | `/auth/login` | Public | Login |
| `GET` | `/auth/me` | Authenticated | Current user |
| `POST` | `/auth/logout` | Authenticated | Logout |

### Departments

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/departments` | Public | List departments; optional `activeOnly=true` |
| `POST` | `/departments` | `ADMIN` | Create department |
| `PUT` | `/departments/:id` | `ADMIN` | Update department |
| `PATCH` | `/departments/:id/toggle` | `ADMIN` | Toggle department field |

### Counters and admin staff

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/counters` | `STAFF`, `RECEPTIONIST`, `ADMIN` | List counters |
| `POST` | `/counters` | `ADMIN` | Create counter |
| `PUT` | `/counters/:id` | `ADMIN` | Update counter |
| `PATCH` | `/counters/:id/availability` | `STAFF`, `ADMIN` | Change counter availability |
| `GET` | `/admin/staff` | `ADMIN` | List staff/reception users |
| `POST` | `/admin/staff` | `ADMIN` | Create staff/reception user |

### Tickets

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/tickets` | `PATIENT`, `RECEPTIONIST` | Generate token |
| `GET` | `/tickets/my-tickets` | `PATIENT` | Strictly own tickets |
| `GET` | `/tickets` | `STAFF`, `RECEPTIONIST`, `ADMIN` | Filter/list tickets |
| `GET` | `/tickets/:id` | Authorized; patient ownership enforced | Ticket detail |
| `PATCH` | `/tickets/:id/cancel` | `PATIENT`, `RECEPTIONIST`, `ADMIN` | Cancel a waiting ticket |
| `PATCH` | `/tickets/:id/recall` | `STAFF` | Recall a called/no-show ticket |
| `GET` | `/tickets/:id/events` | `STAFF`, `RECEPTIONIST`, `ADMIN` | Chronological audit trail |

### Queues

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/queues/:departmentId/status` | Public | Privacy-safe public display status |
| `GET` | `/queues/:departmentId` | `STAFF`, `RECEPTIONIST`, `ADMIN` | Today's department queue |
| `POST` | `/queues/call-next` | Assigned `STAFF` | Atomically call next FIFO ticket |
| `PATCH` | `/queues/:ticketId/start` | Assigned `STAFF` | Start serving a called/recalled ticket |
| `PATCH` | `/queues/:ticketId/complete` | Assigned `STAFF` | Complete serving |
| `PATCH` | `/queues/:ticketId/no-show` | Assigned `STAFF` | Mark called/recalled ticket no-show after grace |

### Analytics

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/dashboard/stats?queueDate=YYYY-MM-DD|all` | `ADMIN` | Overview KPIs |
| `GET` | `/dashboard/department-stats?queueDate=YYYY-MM-DD|all` | `ADMIN` | Department volume and counter performance |
| `GET` | `/dashboard/waiting-time?queueDate=YYYY-MM-DD|all` | `ADMIN` | Overall/per-department timing |
| `GET` | `/dashboard/no-show-rate?queueDate=YYYY-MM-DD|all` | `ADMIN` | Overall/per-department no-show rates |

When `queueDate` is omitted, analytics default to today's local queue date. `all` aggregates across stored queue dates.

### Notifications

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/notifications/my` | `PATIENT` | Patient's newest 50 IN_APP notifications |
| `GET` | `/notifications/ticket/:ticketId` | Authorized; patient ownership enforced | IN_APP notifications for a ticket |

## 6. Real-Time Events & Privacy Safeguards

Socket.IO rooms are:

- `department:<departmentId>` for queue/counter updates
- `counter:<counterId>` for counter availability
- `ticket:<ticketId>` for ticket-specific updates and notifications
- `display:public` for public display updates

Implemented events include `queue:updated`, `counter:updated`, `ticket:updated`, and `notification:new`.

Privacy policy:

- Public queue status and public display payloads expose token numbers, safe status, department/counter names or numbers, and operational counts only.
- The public display never receives patient names, phones, emails, patient IDs, or other patient PII.
- `emitTicketNotification` emits only notification ID, ticket ID, token number, type, message, and timestamp.
- Patients may view only their own tickets and ticket notification history.
- `/notifications/my` is filtered by authenticated patient ID and `IN_APP` channel.
- Reception/staff/admin responses are protected by role middleware; patient ownership is checked separately in ticket and notification handlers.

The browser alert utility only shows notifications after explicit browser permission and only for `TURN_APPROACHING` or `TOKEN_CALLED` payloads.

## 7. Local Setup & Environment Variables

### Prerequisites

- Node.js and npm
- MongoDB local instance or MongoDB Atlas
- Windows PowerShell or Command Prompt

### Backend setup

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Set `server/.env`:

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No; default `5000` | HTTP listener |
| `MONGODB_URI` | Yes | Main application database |
| `MONGODB_TEST_URI` | Test suite | Isolated test database |
| `JWT_SECRET` | Yes | HS256 JWT signing |
| `CLIENT_URL` | Yes | Comma-separated allowed frontend origins |
| `NODE_ENV` | No | Development/production behavior |

Seed development demo roles:

```powershell
cd server
npm run seed
```

The seed command creates development-only demo users for `ADMIN`, `RECEPTIONIST`, and `STAFF`. It refuses to seed when `NODE_ENV=production`.

Start the backend:

```powershell
cd server
npm start
```

### Frontend setup

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Set `client/.env`:

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_URL` | Production yes | Backend API base, including `/api/v1` |
| `VITE_SOCKET_URL` | Production yes | Backend WebSocket origin |

The frontend uses localhost fallbacks only for local development. Production builds require both Vite variables.

### Windows command convention

Use directory changes for every command:

```powershell
cd server
npm test

cd ..\client
npm run build
```

## 8. Testing & Quality Verification

The backend test suite uses Vitest and Supertest against the isolated MongoDB test database.

```powershell
cd server
npm test
```

Implemented suites cover:

- Health endpoint
- Authentication, login/register, JWT, and role middleware
- Department/counter CRUD and availability
- Atomic FIFO token/counter concurrency
- Patient ticket isolation and public PII omission
- Public display and patient queue tracking
- Socket.IO room updates and privacy-safe payloads
- No-show grace period, recall lifecycle, busy counter, and audit events
- Analytics counts, averages, no-show rate, counter performance, and ADMIN RBAC
- Notification lifecycle, simulated SMS records, approaching-turn deduplication, and patient notification isolation
- Comma-separated CORS origin normalization and Render proxy trust

Frontend verification:

```powershell
cd client
npm run build
```

The Vite production build verifies React, route, Recharts, and browser notification code compilation. The `dist/` directory is generated and ignored from Git.

## 9. Live Deployment & Screenshots

- **Live Frontend:** https://healthtokenvault.onrender.com
- **Live API Health:** https://healthtokenvault-api.onrender.com/api/v1/health

### Render configuration

Backend Web Service:

- Root Directory: `server`
- Build Command: `npm install`
- Start Command: `npm start`
- Environment: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `PORT`
- `CLIENT_URL` may contain comma-separated frontend origins

Frontend Static Site:

- Root Directory: `client`
- Build Command: `npm run build`
- Publish Directory: `dist`
- Environment: `VITE_API_URL=https://healthtokenvault-api.onrender.com/api/v1` and `VITE_SOCKET_URL=https://healthtokenvault-api.onrender.com`
- Rewrite rule: `/*` → `/index.html` with Rewrite/200 behavior

The repository includes `client/public/_redirects` containing:

```text
/* /index.html 200
```
