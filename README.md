# Travel Planning and Booking Platform

Software Project I, Winter 2026 (German International University)

Stack: NestJS (backend), Next.js (frontend), MongoDB Atlas (database).

## Live demo

- **Frontend:** https://tripelle.vercel.app/
- **Backend API:** https://travel-platform-api-3kpq.onrender.com/
- **Swagger UI:** https://travel-platform-api-3kpq.onrender.com/api/docs

The backend runs on Render's free plan and may take up to a minute to wake up
after a period of inactivity.

Demo traveler account: **Tripelle Explorer** — `demo@voyara.com` / `Demo1234`

Demo data can be added again (add-only, never deletes) with:

```bash
cd backend && node scripts/seed-demo.mjs
```

## Repository structure

```
travel-platform/
├── backend/          NestJS API (Milestone 1)
├── frontend/         Next.js app (Milestone 2)
├── docs/
│   ├── requirements/ Excel requirements sheet
│   ├── api/          API documentation
│   ├── deployment.md Deployment guide (Vercel + Render)
│   └── qa-checklist.md Full role-flow review checklist
├── AI_PROMPTS.txt    Log of AI prompts (mandatory)
├── .env.example
└── README.md
```

## Backend setup

1. Clone the repo and switch to `develop`:

   ```bash
   git clone <repo-url>
   cd travel-platform
   git checkout develop
   ```

2. Install dependencies:

   ```bash
   cd backend
   npm install
   ```

3. Create `backend/.env` (copy the variable names from `.env.example`).

   Required for the backend and seeded admin:

   ```
   MONGODB_URI=<team-mongodb-atlas-connection-string>
   JWT_SECRET=<your-own-long-random-string>
   ADMIN_EMAIL=<admin email>
   ADMIN_PASSWORD=<admin password with at least one letter and one digit>
   ADMIN_NAME=<admin display name>
   ```

   - `MONGODB_URI`: the connection string sent privately by the team leader.
   - `JWT_SECRET`: generate your own by running this command and copying its output:

     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```

   - `ADMIN_*`: used by the startup seeder to create the single admin account
     (ACC-18). The account is created only if it does not already exist.

   Optional integrations:

   ```
   PLATFORM_CURRENCY=USD
   FXRATES_API_KEY=<optional, for itinerary currency conversion>
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   STRIPE_PUBLISHABLE_KEY=pk_test_...
   COOKIE_SECURE=false
   ```

   - `PLATFORM_CURRENCY`: the single currency used by bookings, payments and
     refunds (PAY-04). Use `USD` for the milestone demo.
   - `FXRATES_API_KEY`: required only when testing live exchange-rate updates;
     cached rates are used when the API is unavailable.
   - Stripe keys are required only for payments and refunds. Use test-mode keys.
   - Set `COOKIE_SECURE=false` only for local HTTP testing if the browser refuses
     the Secure auth cookies. Never use it in production.

   Never commit `.env`.

4. Run the backend:

   ```bash
   npm run start:dev
   ```

5. Open Swagger UI: http://localhost:3000/api/docs

All routes start with `/api`.

## Frontend setup

1. Install dependencies:

   ```bash
   cd frontend
   npm install
   ```

2. Create `frontend/.env.local` (see `frontend/.env.example`):

   ```
   BACKEND_URL=http://localhost:3000
   NEXT_PUBLIC_SITE_URL=http://localhost:3001
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
   NEXT_PUBLIC_PLATFORM_CURRENCY=USD
   ```

   The Next.js server proxies `/api/*` and `/uploads/*` to `BACKEND_URL`, so the
   browser only talks to the frontend origin.

3. Run it on port 3001:

   ```bash
   npm run dev
   ```

4. Open http://localhost:3001. For local payments, run
   `stripe listen --forward-to localhost:3000/api/payments/webhook` and put the
   printed `whsec_...` in `backend/.env` as `STRIPE_WEBHOOK_SECRET`.

## Quality checks

```bash
# backend
cd backend && npm run build && npm run lint

# frontend
cd frontend && npm run typecheck && npm run lint && npm run build
```

## Deployment and review

- Deployment guide (Vercel + Render): [`docs/deployment.md`](docs/deployment.md)
- Full role-flow review checklist: [`docs/qa-checklist.md`](docs/qa-checklist.md)

## Milestone 1 evidence

Swagger, Postman and demo screenshots are stored in the team Drive folder:

[Project evidence — screenshots and Postman runs](https://drive.google.com/drive/folders/18qWhUFBIXJ78CwN7U0Cr9CzVvaD4swA2)

Do not commit screenshots or Postman exports to the repository; keep them in
the shared Drive folder.

## Git workflow

- `main`: stable milestone releases only.
- `develop`: integration branch. Never commit directly to `main` or `develop`.
- Create a branch from the latest `develop` for every task:

  ```bash
  git checkout develop
  git pull origin develop
  git checkout -b feature/FLT-11-flight-search
  ```

- Branch names: `feature/<REQ-ID>-<description>`, `fix/<REQ-ID>-<description>`,
  `refactor/<description>`, `docs/<description>`.
- Commit messages: `feat(flights): add round-trip search`, `fix(hotels): prevent double booking`.
  No vague messages like "update" or "fix".
- Open a Pull Request into `develop`, mention the requirement ID, and wait for the
  team leader's review.
- Never commit secrets or `.env` files.
- Log every AI prompt that materially helped you in `AI_PROMPTS.txt`.

## Module ownership (Milestone 1)

| Module | Owner | Requirement IDs |
|---|---|---|
| auth, users, admin, reports/moderation, reference data | Mariam | ACC, GEN-07, GEN-09, GEN-10, GEN-12, GEN-13 |
| airlines, flights, flight status and policies | Malk | FLT-01, FLT-03 to FLT-09, FLT-30 |
| airports, flight search and flight details | Ghada | FLT-02, FLT-11, FLT-12, FLT-15, FLT-17 |
| flight bookings | Adala | FLT-19 to FLT-29 |
| hotels, room calendars, hotel Swagger documentation | Hana | HTL-01 to HTL-15 |
| hotel bookings, reviews, review moderation | Maya | HTL-16 to HTL-26 |
| payments, notifications | Habiba Ahmed | PAY-01 to PAY-04, GEN-01 |
| itineraries, blog, uploads | Habiba Khaled | ITN, BLG, GEN-08 |

## Frontend ownership (Milestone 2)

| Member | Frontend area | Main requirements |
|---|---|---|
| Mariam | Auth, profile, shared layouts/nav/theme, notifications, admin accounts/providers/reports/bookings/analytics/audit logs | ACC-*, GEN-01, GEN-07, GEN-09, GEN-10, GEN-17 |
| Malk | Airline moderator pages; blog list/detail/editor/comments/likes/tags/author page | FLT-01 to FLT-30, BLG-01 to BLG-13 |
| Ghada | Public flight search/details, Book buttons, round-trip selection; admin bookings/analytics/providers views | FLT-11, FLT-12, FLT-15, FLT-17, ACC-17, BON-01 |
| Adala | Flight booking flow, seat hold, cancellation, e-ticket, flight booking list/details | FLT-19 to FLT-29 |
| Hana | Public hotels, hotel details/rooms, hotel moderator dashboard/profile/rooms/availability | HTL-01 to HTL-15 |
| Maya | Hotel booking flow, reservations, reviews, moderator reservations/replies | HTL-16 to HTL-26 |
| Habiba Ahmed | Checkout with Stripe Elements, policies, payments/refunds UI, notifications | PAY-01 to PAY-04, GEN-01 |
| Habiba Khaled | Itineraries list/create/detail/editor/budget/PDF/public/clone, favourites, itinerary hotels/flights | ITN-01 to ITN-28, BON-02 |

## Implemented bonus features

- HTL-26: hotel moderator reply to a review
- BON-01: admin analytics for confirmed bookings and revenue per provider
- BON-02: favourites for hotels and public itineraries
- BLG-13: attach an itinerary to a blog post
- ITN-28: export an itinerary as PDF

Deferred (not implemented): ACC-02 email verification, ACC-07 forgot password,
GEN-01-B email notifications (all need an SMTP provider), FLT-27 flight change,
FLT-28 seat selection, and ITN-27 attaching bookings to itinerary days.

## Milestones

- Milestone 1 (Backend and API): 20/11
- Milestone 2 (Frontend and integration): 11/12