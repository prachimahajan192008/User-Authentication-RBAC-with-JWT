# BookStore API Studio — Task 2: User Authentication & RBAC with JWT

A full-stack implementation and interactive workbench for **Task 2: User Authentication & RBAC with JWT**, featuring user registration and login, salted password hashing, signed `HS256` JSON Web Tokens, role-based route protection (`reader` and `admin`), SQLite persistence, and a downloadable FastAPI reference code pack.

## Features

- **User Registration & Login**: Register `reader` accounts (`POST /api/auth/register`), claim the initial `admin` account (`POST /api/auth/bootstrap-admin`), and authenticate via JSON or `OAuth2PasswordRequestForm` urlencoded payloads (`POST /api/auth/login`).
- **Salted Password Hashing & Signed JWTs**: Hashes passwords server-side using `crypto.scryptSync` with per-user 16-byte random salts and `crypto.timingSafeEqual`, and signs/verifies `HS256` Bearer tokens.
- **Role-Based Access Control (RBAC)**:
  - `getCurrentUser` protects `/api/auth/me`, `/api/protected/books`, and `/api/jobs` (`401 Unauthorized` when missing, expired, or tampered).
  - `requireAdmin` protects `/api/admin/users`, `/api/admin/audit`, and catalog mutations (`POST/PUT/DELETE /api/books`), returning `403 Forbidden` for non-admin accounts.
- **SQLite Persistence**: Stores users, books, audit logs, background jobs, and verification checks in `data/bookstore.db` via parameterized `node:sqlite` prepared statements.
- **Interactive Workbench & Task 2 Code Pack**:
  - In-memory JWT header/payload inspector (never persisted to `localStorage`).
  - Live protected route and tampered-signature tester.
  - One-click Task 2 verification runner (`POST /api/milestones/2/verify`).
  - Built-in **Task 2 Code Pack** viewer (`app/auth.py`, `app/main.py`, `app/schemas.py`, `app/models.py`, `app/database.py`, `tests/test_api.py`, `Dockerfile`, `docker-compose.yml`).

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Backend**: Node.js 22+, Express 4, `node:sqlite` (`DatabaseSync`), `node:crypto`
- **Reference Task Pack**: Python 3.12, FastAPI, SQLAlchemy 2.0, `python-jose`, `passlib[bcrypt]`, Docker

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` if running locally and optionally set `ADMIN_PASSCODE`:

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"
ADMIN_PASSCODE=
```

- When `ADMIN_PASSCODE` is unset, the first user can claim the initial `admin` account via the **Claim Admin** tab on first run (automatically locking once claimed).
- When `ADMIN_PASSCODE` is set on the server, claiming admin requires matching that configured passcode.

### 3. Run in Development

```bash
npm run dev
```

The Express server and Vite middleware listen on `http://localhost:3000`.

### 4. Type-Check, Build, and Run in Production

```bash
npm run lint
npm run build
npm start
```

## Key API Endpoints

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/status` | Public | Returns whether an initial admin exists |
| `POST` | `/api/auth/bootstrap-admin` | First-run / Passcode | Claims initial admin account and issues JWT |
| `POST` | `/api/auth/register` | Public | Registers a `reader` account and issues JWT |
| `POST` | `/api/auth/login` | Public | Authenticates credentials (JSON or form) and issues JWT |
| `GET` | `/api/auth/me` | `Bearer` JWT | Returns verified claims for the active user |
| `GET` | `/api/protected/books` | `Bearer` JWT | Protected catalog route guarded by `getCurrentUser` |
| `GET` | `/api/admin/users` | `admin` role | Lists registered accounts without password hashes |
| `GET` | `/api/admin/audit` | `admin` role | Returns recent security and RBAC audit logs |
| `POST` | `/api/milestones/2/verify` | Public | Runs live Task 2 hashing and JWT verification checks |

## Project Structure

```text
├── server.ts                  # Express entrypoint & Vite middleware
├── server/
│   ├── auth.ts                # scrypt hashing, HS256 JWT signing/verification, RBAC guards
│   ├── db.ts                  # SQLite schema & parameterized queries
│   ├── jobs.ts                # Async background task worker
│   ├── openapi.ts             # OpenAPI 3.1.0 specification generator
│   └── validation.ts          # Request payload validation (422 details)
├── src/
│   ├── App.tsx                # Task 2 workspace shell
│   ├── components/
│   │   ├── TopBar.tsx         # Navigation header
│   │   ├── AuthRbacView.tsx   # Auth console, JWT inspector & RBAC tester
│   │   ├── Task2BriefView.tsx # Task 2 specification & verification view
│   │   └── TaskPackModal.tsx  # FastAPI & Docker reference code viewer
│   ├── data/taskPack.ts       # Task specs & FastAPI/Docker source bundle
│   └── types/api.ts           # Shared TypeScript interfaces
├── .env.example
└── package.json
```
