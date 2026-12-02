# JalRakshak implementation plan

## Scope and design

Build the requested 20 page types in one Svelte application backed by a layered Bun/Hono API. Use a soft slate light theme with restrained blue accents, custom Svelte/Tailwind components, line icons, readable system typography, and compact tables. Avoid decorative dots, filler copy and purchased starter packs. Use shimmer only for loading skeletons, respecting reduced-motion preferences. Do not use React, Next.js, Express, Django, FastAPI, MongoDB, Supabase, Neon, Firebase, JWT, chart/UI kits, Leaflet or Socket.IO.

Use database-backed opaque sessions, CSS bars for area comparisons, standard fetch with explicit refresh, and manual Render configuration. Schedules and issues remain separate. Resident reports are always labelled unverified; resolving a repair never produces a water-quality certification.

## Page-by-page features

| Role / page | Features and rules |
| --- | --- |
| Resident: Login / Register | Shared sign-in, resident-only registration, validation, logout, session expiry. Public registration cannot select an elevated role. |
| Resident: Home | Area filter; totals for open, in progress and resolved reports; CSS comparison chart by area; upcoming schedule; own recent issues. |
| Resident: Supply Schedule | Area filter, dated supply windows in IST, operator notices, empty/loading/error states. |
| Resident: Report Issue | Area, leak/low pressure/missed supply, landmark, description; unverified label; saved reference and detail navigation. |
| Resident: My Issues | Own issues only; text and status filters; reference, area, created date and current status. |
| Resident: Issue Detail | Own report, assignee, ordered timeline and notes; no operator controls. |
| Operator: Queue / Inbox | Issues only in assigned areas, search and status filters, detail navigation. |
| Operator: Issue Detail (Action) | Acknowledge, assign to an eligible operator, start work, resolve; required progress note; permission and transition validation. |
| Operator: Manage Schedule | Assigned-area schedules; publish or edit a supply window, no cross-area writes. |
| Operator: Area Stats | Open/resolved comparisons for assigned areas, aggregate counts. |
| Admin: Overview | Community-wide metrics, charts and recent issue navigation. |
| Admin: Manage Users | Search/filter accounts, role, assigned areas and active state; create/edit links. |
| Admin: Create / Edit User | Name, email, role, operator-area assignment, initial/optional reset password, activate/deactivate; protect own admin access. |
| Admin: Manage Areas | Create/edit area and ward, non-destructive changes preserving report history. |
| Admin: All Issues | All-area issue list with search/status/area filters. |
| Admin: Issue Detail (Admin) | Full timeline and same validated operator workflow across all areas. |
| Admin: All Schedules | All-area schedule list, publish/edit and delete a window with confirmation. |
| Admin: Water Quality Results | Separate lab-result records: area, sample date, lab, report reference, finding, evidence URL, draft/confirmed state. Confirmation requires evidence metadata and an explicit administrator action; records are not generated from complaints. |
| Admin: Audit Log | Append-only records for material writes: actor, action, entity and time; filter by action. No passwords or session tokens in logs. |
| Admin: Settings | Community display name, support email and resident-registration switch. Fixed IST schedule convention shown explicitly. |

## Architecture

Frontend pages -> feature components -> typed API client -> Hono routes/middleware -> controllers -> services -> repositories -> SQLite/libSQL.

- Shared `packages/contracts` contains Zod request schemas and public response types.
- The API composition root injects repositories into services. Business rules live in services; parameterized SQL lives in repositories.
- Status changes, timeline events and audit records use transactions.
- API permissions are authoritative. Hiding navigation does not grant or revoke access.
- Sessions are random opaque tokens. Only SHA-256 token hashes are stored server-side. The MVP frontend stores its token in tab-scoped sessionStorage; logout revokes it. No JWT.
- Hash-based page routing supports direct links on a static host without server-side routing.
- Local SQLite and deployed Turso use `@libsql/client`; remote connectivity is a separate deployment verification step.

## Build sequence

1. Workspace, runtime, shared contracts, database migrations and local demo seed.
2. Sessions, registration, account state and server-side role/area guards.
3. Core resident/operator flow with atomic timelines, schedules and aggregate counts.
4. Administrative CRUD, separate quality results, audit log and settings.
5. Monochrome page shell and the 20 page types, responsive layouts and accessible forms.
6. Type checks, production build, integration tests, desktop/mobile browser checks.
7. Render deployment configuration and setup documentation. Actual hosting requires the user's repository and Render/Turso configuration; do not claim deployment from local success.

## Required acceptance flow

Publish schedules for two areas -> sign in as a resident -> submit a leak -> sign in as an operator -> acknowledge -> assign -> start work -> resolve -> revisit the resident timeline -> confirm aggregate counts. Verify unrelated residents cannot read the issue and operators cannot act outside assigned areas. Confirm repair resolution does not alter separate water-quality records.
