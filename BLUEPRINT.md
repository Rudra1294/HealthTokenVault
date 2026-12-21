# HealthTokenVault – Complete MERN Project Blueprint

**Project Type:** Internship Assessment  
**Description:** Hybrid Digital & Physical Queue Management System for Clinics and Hospitals.  
A centralized queue management platform that allows patients to join queues digitally or receive physical tokens at reception, while hospital staff manage counters, patient flow, and analytics through a real-time dashboard.

**Scope:** Functional single-hospital application with multiple departments and counters (architected for future multi-hospital support without implementing multi-tenant complexity now).

---

## 1. Project Overview & Target Users

### Healthcare Design Boundary
HealthTokenVault manages **administrative waiting lists**, not medical triage. Emergency patients must follow the hospital's established clinical emergency process. Staff-authorized priority overrides must never replace medical judgment.

### Target Roles
| Role | Responsibilities |
|---|---|
| `PATIENT` | Generate digital token, track queue position/wait time, receive updates, cancel permitted tokens |
| `RECEPTIONIST` | Register walk-in patients, generate physical tokens, search tokens, view active queues, handle cancellations/corrections |
| `STAFF` | Manage assigned counter, call next patient, mark serving, complete, skip/no-show, recall |
| `ADMIN` | Manage departments, counters, staff accounts, staff-to-counter assignments, and operational analytics |

---

## 2. Core Application Modules
1. **Patient Portal:** App-free queue join, department selection, digital token generation, live queue position, estimated wait time, token status, permitted cancellation.
2. **Reception Dashboard:** Walk-in registration, physical token generation, search by token, view all active queues, cancellations and corrections.
3. **Staff / Counter Dashboard:** View assigned department queue, call next, mark serving, complete consultation, mark no-show, recall, recent activity.
4. **Public Display Board:** Real-time display of currently serving tokens, counter numbers, and recently called tokens. **Never display patient names or medical information.**
5. **Admin Dashboard:** Manage departments, counters, staff registration, staff-to-counter assignments, monitor queues, view operational analytics.
6. **Notification System:** Turn-approaching and token-called alerts, browser notifications (when supported), optional/mocked SMS logging.
7. **Queue Analytics:** Total patients served, average waiting time, average service duration, no-show rate, department-wise volume, counter performance.

---

## 3. Core User Workflows
- **Online Registration (Patient):** Open app / scan QR → select department → enter name and optional mobile → backend verifies department is active and accepting tokens → generates token (e.g., `GM-025`) → patient tracks live status.
- **Walk-In Registration (Receptionist):** Receptionist enters basic details and selects department → generates token from the **same** department queue sequence → prints/writes token → patient watches public display board.
- **Calling & Serving (Staff):** Staff clicks **Call Next** → next eligible patient atomically marked `CALLED` → public display updates in real time → staff marks `SERVING` → clicks **Complete** → stats update and counter becomes available.
- **No-Show & Recall:** `CALLED` → wait configurable grace period (default 2 minutes) → staff marks `NO_SHOW` → if patient arrives later, staff may `RECALL` (all actions logged in `queueEvents`; no silent queue edits). Patient cancellation sets status to `CANCELLED`.
- **Disconnection Handling:** Offline patient tokens persist in MongoDB. If backend is unreachable, reception uses paper-token fallback and reconciles later (full offline sync is postponed).

---

## 4. Business Rules & Queue Logic
- **Daily Token Sequences:** Per-department daily sequences (`GM-001`, `DR-001`, `OR-001`, `PD-001`) resetting each operating day while preserving historical records.
- **Queue Ordering:** Unified FIFO across `ONLINE` and `RECEPTION` tokens. Authorized staff can apply logged priority overrides.
- **Status Lifecycle (Backend-Enforced):**
  - Primary: `WAITING` -> `CALLED` -> `SERVING` -> `COMPLETED`
  - Alternative: `WAITING` -> `CANCELLED` | `CALLED` -> `NO_SHOW` | `NO_SHOW` -> `RECALLED` | `CALLED` -> `RECALLED`
- **Multi-Counter Concurrency:** Multiple counters per department can call next independently. Two counters clicking **Call Next** simultaneously must **never** claim the same patient (enforced via atomic MongoDB operations / replica-set transactions).
- **Estimated Wait Time Formula:**
  `Estimated Wait = (Patients Ahead * Average Service Time) / Active Counters`

---

## 5. MongoDB Database Schema (`healthtokenvault` via Mongoose)

### 5.1 `users`
- `name`: String (required)
- `email`: String (unique, sparse index)
- `phone`: String (optional)
- `password`: String (bcrypt hash, required)
- `role`: Enum `["PATIENT", "RECEPTIONIST", "STAFF", "ADMIN"]`
- `isActive`: Boolean (default `true`)
- `timestamps`: `createdAt`, `updatedAt`

### 5.2 `departments`
- `name`: String (required)
- `code`: String (required, unique, uppercase, e.g., `"GM"`)
- `description`: String
- `averageServiceTime`: Number (minutes, default `10`)
- `isActive`: Boolean (default `true`)
- `acceptingTokens`: Boolean (default `true`)
- `openingTime`: String (e.g., `"09:00"`)
- `closingTime`: String (e.g., `"17:00"`)
- `createdAt`: Date

### 5.3 `counters`
- `counterName`: String (required)
- `counterNumber`: Number (required)
- `departmentId`: ObjectId (ref `Department`, required)
- `assignedStaffId`: ObjectId (ref `User`, default `null`, 1 staff per counter in MVP)
- `isActive`: Boolean (default `true`)
- `isAvailable`: Boolean (default `true`)
- `timestamps`: `createdAt`, `updatedAt`

### 5.4 `tickets`
- `tokenNumber`: String (required, e.g., `"GM-025"`)
- `sequenceNumber`: Number (required)
- `queueDate`: String (required, `"YYYY-MM-DD"`)
- `patientId`: ObjectId (ref `User`, nullable for walk-ins)
- `patientName`: String (required)
- `patientPhone`: String (optional)
- `departmentId`: ObjectId (ref `Department`, required)
- `counterId`: ObjectId (ref `Counter`, default `null`)
- `entryMethod`: Enum `["ONLINE", "RECEPTION", "KIOSK"]`
- `status`: Enum `["WAITING", "CALLED", "SERVING", "COMPLETED", "NO_SHOW", "CANCELLED", "RECALLED"]`
- `createdAt`, `calledAt`, `servingAt`, `completedAt`: Date
- `estimatedWaitMinutes`: Number
- **Indexes:**
  - Compound query index: `{ departmentId: 1, queueDate: 1, status: 1, sequenceNumber: 1 }`
  - Unique sequence index: `{ departmentId: 1, queueDate: 1, sequenceNumber: 1 }` (unique)

### 5.5 `queueSequences`
- `departmentId`: ObjectId (ref `Department`, required)
- `queueDate`: String (required, `"YYYY-MM-DD"`)
- `lastSequence`: Number (default `0`)
- `updatedAt`: Date
- **Index:** `{ departmentId: 1, queueDate: 1 }` (unique)
- **Usage:** Atomic `findOneAndUpdate({ departmentId, queueDate }, { $inc: { lastSequence: 1 } }, { new: true, upsert: true })`.

### 5.6 `notifications`
- `ticketId`: ObjectId (ref `Ticket`)
- `patientId`: ObjectId (ref `User`)
- `type`: Enum `["TOKEN_GENERATED", "TURN_APPROACHING", "TOKEN_CALLED", "TOKEN_COMPLETED", "TOKEN_CANCELLED"]`
- `channel`: Enum `["IN_APP", "BROWSER", "SMS"]`
- `message`: String
- `deliveryStatus`: String
- `sentAt`, `createdAt`: Date

### 5.7 `queueEvents` (Audit Trail)
- `ticketId`: ObjectId (ref `Ticket`, required)
- `eventType`: String (required)
- `previousStatus`: String
- `newStatus`: String
- `performedBy`: ObjectId (ref `User`)
- `counterId`: ObjectId (ref `Counter`)
- `remarks`: String
- `createdAt`: Date

---

## 6. Tech Stack & Architecture Decisions
- **Frontend:** React.js + Vite, Tailwind CSS, Lucide React, React Router, Axios, Socket.IO Client, Recharts.
- **Backend:** Node.js, Express.js (ES Modules), MongoDB Atlas, Mongoose, JWT (`localStorage` + `Authorization: Bearer <token>`), bcryptjs, Socket.IO, Zod, Helmet, CORS, express-rate-limit.
- **Testing:** Vitest + Supertest against isolated `MONGODB_TEST_URI` (`healthtokenvault_test`).
- **Deployment Target:** Render (Backend Web Service + Frontend Static Site).
- **Socket.IO Rooms:** `department:<DEPARTMENT_ID>`, `counter:<COUNTER_ID>`, `ticket:<TICKET_ID>`. MongoDB is always the single source of truth; Socket.IO only broadcasts committed DB changes (e.g., `queue:updated`).

---

## 7. Folder Structure

### Backend (`server/`)
server/
├── src/
│   ├── config/        (db.js, cors.js, socket.js)
│   ├── models/        (User.js, Department.js, Counter.js, Ticket.js, QueueSequence.js, Notification.js, QueueEvent.js)
│   ├── controllers/   (authController.js, ticketController.js, queueController.js, counterController.js, adminController.js)
│   ├── services/      (queueService.js, tokenService.js, notificationService.js, analyticsService.js)
│   ├── routes/        (authRoutes.js, ticketRoutes.js, queueRoutes.js, counterRoutes.js, adminRoutes.js)
│   ├── middleware/    (authMiddleware.js, roleMiddleware.js, errorMiddleware.js, validateMiddleware.js)
│   ├── validators/
│   ├── utils/
│   ├── app.js         (Express app exported for Supertest)
│   └── server.js      (HTTP server + Socket.IO + DB connect + listen)
├── tests/
├── .env.example
└── package.json

### Frontend (`client/`)
client/
├── src/
│   ├── assets/
│   ├── components/    (common/, dashboard/, queue/, tokens/, layout/)
│   ├── pages/
│   │   ├── patient/   (JoinQueue.jsx, MyToken.jsx, QueueStatus.jsx)
│   │   ├── reception/ (ReceptionDashboard.jsx, RegisterWalkIn.jsx)
│   │   ├── staff/     (CounterDashboard.jsx)
│   │   ├── admin/     (AdminDashboard.jsx, Departments.jsx, Counters.jsx, StaffManagement.jsx)
│   │   ├── display/   (PublicDisplay.jsx)
│   │   ├── Login.jsx
│   │   └── NotFound.jsx
│   ├── context/       (AuthContext.jsx)
│   ├── services/      (api.js, authService.js, ticketService.js, socketService.js)
│   ├── hooks/
│   ├── layouts/
│   ├── routes/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── .env.example
└── package.json

---

## 8. Versioned REST API (`/api/v1/...`)
Standard response format: `{ "success": true|false, "message": "...", "data": ... }`  
HTTP status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`.

- **Health:** `GET /api/v1/health` (Public)
- **Auth:** `POST /auth/register` (Public), `POST /auth/login` (Public), `GET /auth/me` (Auth), `POST /auth/logout` (Auth)
- **Departments:** `GET /departments` (Public), `POST /departments` (Admin), `PUT /departments/:id` (Admin), `PATCH /departments/:id/toggle` (Admin)
- **Tickets:** `POST /tickets` (Patient/Receptionist), `GET /tickets/:id` (Authorized), `GET /tickets/my-tickets` (Patient), `GET /tickets` (Staff/Receptionist/Admin), `PATCH /tickets/:id/cancel` (Authorized), `PATCH /tickets/:id/recall` (Authorized staff)
- **Queues:** `GET /queues/:departmentId` (Staff/Receptionist/Admin), `GET /queues/:departmentId/status` (Public, limited), `POST /queues/call-next` (Assigned staff), `PATCH /queues/:ticketId/start` (Assigned staff), `PATCH /queues/:ticketId/complete` (Assigned staff), `PATCH /queues/:ticketId/no-show` (Assigned staff)
- **Counters:** `GET /counters` (Staff/Admin), `POST /counters` (Admin), `PUT /counters/:id` (Admin), `PATCH /counters/:id/availability` (Assigned staff/Admin)
- **Analytics (Admin):** `GET /dashboard/stats`, `GET /dashboard/department-stats`, `GET /dashboard/waiting-time`, `GET /dashboard/no-show-rate`

---

## 9. UI/UX Design
- **Style:** Clean, minimal, accessible healthcare SaaS. Mobile-responsive patient portal; desktop-focused staff/admin dashboards.
- **Color Palette:** Primary `#2563EB`, Secondary `#0F172A`, Background `#F8FAFC`, Success `#16A34A`, Warning `#F59E0B`, Error `#DC2626`, Cards `#FFFFFF`.

---

## 10. Security, Validation & Error Handling
- Hash passwords with `bcryptjs`; JWT auth (`Authorization: Bearer`); RBAC middleware; Zod input validation; rate limiting on login and public token generation; CORS restricted to `CLIENT_URL`; `.env` secrets; private ticket isolation; no PII on public display; audit logging in `queueEvents`.
- **Handled Errors:** Closed department, department not accepting tokens, invalid ObjectId, cancelling completed token, calling next while counter is busy, two counters claiming same patient (`409`), duplicate token generation, MongoDB connection failure, Socket.IO disconnection.

---

## 11. Development Phases
1. Project setup, MongoDB, and architecture *(Essential)*
2. Authentication and roles *(Essential)*
3. Departments and counters *(Essential)*
4. Token generation and queue engine *(Essential)*
5. Reception and staff dashboards *(Essential)*
6. Socket.IO real-time synchronization *(Essential)*
7. Patient token tracking and public display board *(Essential)*
8. No-show and recall handling *(Essential)*
9. Analytics and notifications *(Enhancement)*
10. Automated testing (Vitest + Supertest), Render deployment, and README *(Essential)*

### Known Limitations (Postponed Features)
- No online payments, doctor appointment scheduling, EMR, prescriptions, or AI medical triage.
- Simplified average-based wait-time estimate (not ML/throughput-based).
- No native mobile apps, full offline synchronization, or multi-hospital SaaS tenancy.
<!-- - Render free-tier web service may experience cold-start spin-down after 15 minutes of inactivity. -->