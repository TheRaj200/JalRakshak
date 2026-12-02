# JalRakshak

Community water schedules, resident reports and repair tracking. Svelte + TypeScript + Tailwind frontend, Bun + Hono API, SQLite locally and hosted libSQL/Turso for persistent Render deployment.

## Start locally

Requires Bun 1.4.5. Run commands from the repository root.

```sh
bun install --frozen-lockfile
```

Copy `.env.example` to `.env` and `apps/web/.env.example` to `apps/web/.env`. For the local fictional demo, set `ALLOW_DEMO_SEED=true` in the root `.env` and `VITE_DEMO_MODE=true` in `apps/web/.env`.

```sh
bun run db:migrate
bun run db:seed
bun run dev
```

- Frontend: http://localhost:5173
- API health: http://localhost:3000/api/v1/health
- SQLite file: `data/jalrakshak.db` (ignored by Git)
- On this Windows workspace, `./dev.ps1` also works with the project-local Bun installation in `.tools`. `.tools` is not committed; a fresh checkout should install Bun normally.

The existing local environment is initialized with synthetic demo data. Seed data contains two areas, four users, five issue examples, and today's supply windows. Rerunning the seed adds missing samples/current-day windows without resetting existing issue status. It never seeds a remote or production database. No water-quality result is seeded or inferred from a report.

### Local demo sign-in

| Role | Email | Password |
| --- | --- | --- |
| Resident | resident@jalrakshak.demo | JalDemo@2026 |
| Operator | operator@jalrakshak.demo | JalDemo@2026 |
| Admin | admin@jalrakshak.demo | JalDemo@2026 |

The login screen's demo buttons sign in with these credentials in one click when `VITE_DEMO_MODE=true`. This is a frontend build setting: changing it on Render requires a new frontend build. It does not create accounts in the connected database. There is also a second resident, `meera@jalrakshak.demo`, for access-isolation tests. Demo credentials are intentionally public and must never be used for real accounts.

## Pages

See [the page-by-page implementation plan](docs/IMPLEMENTATION_PLAN.md). Page types share components while retaining separate role-specific routes.

| Workspace | Routes after `#` |
| --- | --- |
| Authentication | `/login` (login and resident registration) |
| Resident | `/resident/home`, `/resident/schedules`, `/resident/report`, `/resident/issues`, `/resident/issues/:id` |
| Operator | `/operator/queue`, `/operator/issues/:id`, `/operator/schedules`, `/operator/stats` |
| Admin | `/admin/overview`, `/admin/users`, `/admin/users/new`, `/admin/users/:id`, `/admin/areas`, `/admin/issues`, `/admin/issues/:id`, `/admin/schedules`, `/admin/quality`, `/admin/audit`, `/admin/settings` |

Create/Edit User is one page type with two routes. Login/Register is one page type with two modes, matching the requested 6 resident, 4 operator and 10 admin page types.

## Architecture

```text
Svelte pages / feature components
  -> typed API client
  -> Hono routes / validation / authentication
  -> controller (HTTP adapter)
  -> service (permissions and business rules)
  -> repository (parameterized SQL)
  -> SQLite / remote libSQL
```

- `apps/web/src/pages`: role-specific screens and administration pages.
- `apps/web/src/features`: reusable authentication, issue and schedule forms/workflows.
- `apps/web/src/lib`: API client, formatting, custom components, accessible loading skeletons and soft slate/blue CSS/Tailwind theme.
- `apps/api/src/modules`: auth, areas, schedules, issues, dashboard and admin; layered by feature.
- `apps/api/src/app.ts`: composition root, dependency injection, security headers, CORS, body limits and error responses.
- `apps/api/src/db`: connection, versioned migrations, local seeds and initial-admin setup.
- `packages/contracts`: shared Zod validation and public types; no database secrets or internal models.

Simple read-only route handlers act as their own HTTP adapter. Business logic remains in services. No global ORM singleton, generic repository framework or microservices.

### Core invariants

1. Only residents create resident reports; public registration always assigns the resident role.
2. Residents see only their own issue details. Operators see and act only within assigned areas. Admin endpoints require an active admin account.
3. `reported -> acknowledged -> assigned -> in_progress -> resolved` is enforced in a database transaction. Assignment requires an eligible active operator/admin. Each status change writes its timeline and audit entry in the same transaction.
4. Schedules, issues and lab results use separate tables. Resolving an issue never confirms water quality. Lab results start as drafts and require explicit admin confirmation with lab identity, sample date, report reference and an HTTPS evidence URL. The application records the administrator's verification; it does not inspect the remote evidence or test water.
5. Schedule times are IST. Overnight windows should be entered as separate dated windows. Publishing the same area/date/start time updates that window; Edit can change the full window. Only admins delete schedules.
6. Passwords use Argon2id. Sessions are random opaque bearer tokens, stored only as SHA-256 hashes in the database, with expiry and revocation. No JWT. User changes revoke that user's sessions. Admins cannot edit their own account through the dashboard.
7. The frontend keeps the bearer token in tab-scoped `sessionStorage`, not a cookie. This avoids cross-site cookie dependencies between two Render subdomains; it requires keeping scripts and dependencies trusted. There is no `{@html}` rendering of user content. Production static hosting includes a CSP. A same-site deployment can later move to HttpOnly cookies with CSRF protection.
8. Updates use normal API requests and explicit refresh. No Socket.IO, Leaflet, chart kit, UI component kit, or purchased deployment pack. Charts are CSS bars; UI components are custom Svelte/Tailwind.

## Checks

```sh
bun run check
bun run test
bun run test:web
bun run build
```

Integration tests use an isolated file-backed SQLite database under `data/`, with cleanup. They cover permissions, the complete reporting workflow, timeline consistency, schedule writes, user administration, registration restrictions, separate lab records, audit records and token revocation. Tests do not touch the development database.

Pagination tests also cover full-history access, role-scoped counts, escaped searches, invalid page parameters and user detail lookup. Frontend tests cover stale-response protection, debounced search, page-size resets, deletion of the last page, retry behavior and accessible select interaction.

The frontend production output is `apps/web/dist`. API source runs directly under Bun.

## Deploy to Render

`render.yaml` configures a static frontend and a free Bun API web service. No cloud resources are created by the local setup.

1. Create a hosted **libSQL-compatible Turso database**. This code uses `@libsql/client`, not the separate Turso-native rewrite SDK. Keep its URL and auth token server-side.
2. Push this repository (including `bun.lock`, excluding `.env`, `.tools` and `data`) to your Git provider. Connect it to Render using the Blueprint or configure the two services manually.
3. API environment: set `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, and `CORS_ORIGINS` to the exact public frontend origin (no trailing slash). Bun and production settings are included in the Blueprint.
4. Frontend environment: set `VITE_API_URL` to the public API origin, without `/api`; set `VITE_DEMO_MODE=false`. Changes require rebuilding the frontend.
5. The API applies additive migrations at startup before listening. Demo seeds never run at startup. The frontend uses hash routes, so direct links do not require a catch-all rewrite.
6. Bootstrap the first real administrator from a trusted local terminal using an ignored `.env.admin` containing the remote DB credentials and `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Use a new strong password, then run:

```sh
bun --env-file=.env.admin apps/api/src/db/create-admin.ts
```

Remove the private setup file after use. The command refuses to bootstrap if an active admin already exists. Create areas and operator accounts in the admin dashboard, then publish schedules. Cloud sign-in/connectivity still needs to be verified against the actual deployed environment.

Render free web services sleep when idle and cannot persist local SQLite files. Use the remote database with free compute. For an intentionally paid SQLite deployment, attach a persistent disk, point `DATABASE_URL` inside its mount path and explicitly set `ALLOW_PERSISTENT_SQLITE=true`.

References: [Render free services](https://render.com/docs/free), [Render Blueprint fields](https://render.com/docs/blueprint-spec), [Render Bun versions](https://render.com/docs/bun-version).

## Current scope

- Issues, users, schedules, lab records and audit logs use server pagination (`page`, `pageSize`, default 10, maximum 50). Responses include `pagination: { page, pageSize, total, totalPages }`; issue ownership and operator access apply before counting and slicing. Issues, users and audit support `search`. Area management pages paginate the shared area metadata locally.
- Schedule lists show today and upcoming windows with pagination; there is no historical schedule archive. Public `areaIds` filtering limits supply windows before pagination; it does not restrict public schedule visibility.
- Pages fetch their own lists. Area/community metadata is reused in memory for up to 60 seconds and refreshed explicitly after edits. Session permissions are checked against the database on every protected request; there is no authentication cache. Initial list loads use skeletons, subsequent loads retain the previous rows, and search waits 300 ms after typing. Login renders immediately while community settings load.
- No photos, SMS/email delivery, map, password-reset email, or background polling is included.
- Lab evidence is an external HTTPS link. There is no file upload or automated evidence verification.
- Login throttling is in-process and suitable for the single-instance MVP. Distributed throttling and email verification are future production hardening.
- Startup/configuration fails clearly when a production instance accidentally points to an ephemeral local SQLite file.
