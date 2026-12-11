# Final Evaluation Readiness — Mariam

This is the working checklist for the 12 December evaluation (10:00–12:00).
The app is deployed and the evaluation seed is in the database.
No build or redeploy is needed during the slot.

## 1. Links to open before the evaluation

- Frontend: https://tripelle.vercel.app/
- Backend API: https://travel-platform-api-3kpq.onrender.com/
- Swagger: https://travel-platform-api-3kpq.onrender.com/api/docs
- Stripe test dashboard: https://dashboard.stripe.com/test/dashboard
- MongoDB Atlas: https://cloud.mongodb.com/
- GitHub repository: https://github.com/Mari121177/travel-platform
- Submission zip: `../Travel-Platform-Submission.zip`
- Local account list: `backend/eval-credentials.local.txt` (never commit/share publicly)

Also open: the code in your editor, and one browser profile/session per role
(traveler, admin, airline moderator, hotel moderator).

## 2. Before the slot (about 09:40–09:50)

1. Open the links above and confirm the frontend and `/api/airports` load.
2. Keep the Stripe test dashboard and Atlas open.
3. Do **not** redeploy during the slot.
4. For the time-sensitive rows, log in as U2 first (only if you want the S1
   inactive-session test), then run:

   ```bash
   cd backend
   EVAL_DATE=2026-12-12 node scripts/reapply-evaluation-timers.mjs
   ```

   This locks U4 for 15 minutes, backdates U2's session, and creates a fresh
   10-minute HOLD-F5. If U4/HOLD-F5/S1 are not tested, this script is optional.
5. Tell the evaluator which bonuses are claimed:
   - HTL-26, BON-01, BON-02, BLG-13, ITN-28, deployment bonus.
   - Not claimed: ACC-02, ACC-07, GEN-01-B (email), FLT-27, FLT-28, ITN-27.

## 3. What is prepared in the database

- Reference data: countries, cities, airports, attractions (including Luxor/LXR).
- Evaluation accounts U1–U12 and M1–M5; admin A1; demo traveler.
- Airlines AL1/AL2/AL4, flights F1–F11, hotels H1/H2/H4 and rooms R1–R8.
- Confirmed/cancelled/expired flight and hotel bookings created with real Stripe
  test payments (FB1–FB7, HB1–HB6).
- H1 has 11 evaluation reviews (including U5) + the demo review; REP1–REP4.
- Notifications NOT1 and audit history LOG1.
- Itineraries I1–I7 (I3c clone), blog P1–P15, comments/likes, reports.
- Evaluation data is **add-only** alongside the demo data, as agreed.

## 4. Your part — code walkthrough

### Authentication (`backend/src/auth`)

- `auth.controller.ts`: `POST /auth/register`, `POST /auth/login`,
  `POST /auth/refresh`, `GET /auth/me`, `PATCH /auth/change-password`,
  `POST /auth/logout`.
- `auth.service.ts`:
  - Register validates name/email/password/consent, rejects duplicate email,
    hashes the password with bcrypt (salted hash only).
  - Login uses `bcrypt.compare`, returns a generic “invalid email or password”
    for bad credentials, and checks suspended/deactivated accounts.
  - Lockout: after 5 consecutive failures the account is locked for 15 minutes
    (`failedLoginAttempts`, `lockUntil`); a successful login resets the counter.
  - Refresh: rotates the refresh token; only the hashed current token is stored.
  - Logout revokes the refresh token.
- `auth.cookies.ts`: access/refresh tokens are **httpOnly, Secure, SameSite**
  cookies; refresh cookie path is `/api/auth`; nothing is stored in
  localStorage/sessionStorage (ACC-19).
- `guards`: global auth guard, `@Public`, `@Roles`; role checks are enforced on
  the backend, not only in the UI.
- Session expiry: `lastActivityAt` is checked for 30-minute inactivity.

### Users (`backend/src/users`)

- `GET /users/me`, `PATCH /users/me` (name, phone, preferred currency),
  `DELETE /users/me` (deactivate after confirmation).
- Deactivation is blocked while the user has upcoming Confirmed bookings.
- Deactivated users cannot log in; their posts/public itineraries are hidden and
  their comments/reviews show “Deleted user”.

### Admin (`backend/src/admin`)

- `GET /admin/accounts`: paginated list, search by name/email, filter by role/status.
- `POST /admin/moderators`: creates a moderator linked to exactly one provider
  (provider dropdown); temporary password + forced change at next login.
- `PATCH /admin/accounts/:id/suspend|reactivate`: suspend/reactivate users and
  moderators; suspended users cannot log in.
- `POST /admin/users/:id/reset-password`: temporary password; must change at next login.
- `GET /admin/providers`: hotels/airlines for the dropdown.
- `PATCH /admin/providers/:type/:id/deactivate|reactivate`: hidden from search and
  unbookable while deactivated; existing Confirmed bookings stay valid; affected
  moderators/guests get in-app notifications.
- `GET /admin/bookings`: merged flight + hotel bookings, read-only, filter by
  type/status/date range, 10 per page, user name/email, local airport times.
- `GET /admin/analytics`: confirmed/completed bookings and revenue per provider
  for a period.
- `GET /admin/audit-logs`: admin actions (suspensions, deletions, provider changes).

### Reports and moderation (`backend/src/reports`)

- `POST /reports`: a user reports a post, comment, review or itinerary, at most
  once per item.
- Admin list/resolve: dismiss, hide or delete the reported content.
- Direct hide/delete for any post/comment/review/itinerary.
- Hidden content is visible only to its author and admins.
- Every admin action is audited.

### Reference data (`backend/src/reference-data`)

- `reference-data.seeder.ts` reads the CSV files at startup and upserts
  countries, cities, airports and attractions. Luxor/LXR was added as required.
- `GET /reference/countries`, `GET /reference/cities`.

### Frontend foundation

- `frontend/src/lib/auth/AuthProvider.tsx`: loads `/auth/me`, login/logout,
  handles the session-expired event.
- `frontend/src/lib/api/client.ts`: same-origin requests with cookies, automatic
  refresh on 401, and a global `auth:expired` event.
- `frontend/src/components/layout/RouteGuard.tsx`: role checks and redirect to
  `/login?next=...`.
- `frontend/src/components/layout/nav-config.ts`: role-based navigation.
- Shared layouts, UI components, notifications bell, purple Tripelle theme.
- The home “boarding pass” banner is guest-only; signed-in users do not see the
  Create account/Log in call to action.

## 5. Next.js rendering choices (be ready to explain)

- Blog list/search: dynamic server rendering (URL holds query/tag/page).
- Published blog post: ISR (revalidated every 5 minutes, and immediately after
  author edits via a server action).
- Author page: ISR.
- Public itinerary detail/search: client components because of clone, favourite,
  report and live search interactions.
- Private itinerary detail, bookings, admin/moderator dashboards: dynamic
  server/client rendering as appropriate.
- Blog editor and itinerary editor: client components.
- No authentication tokens in browser-accessible storage; cookies only.

## 6. Demo script for your part

1. **Guest**: open a protected page → redirect to login with `next`.
2. **Traveler**: register/login, edit profile, change password; show deactivation
   blocked by the protected Confirmed booking on U1/demo.
3. **Admin**:
   - Accounts: search/filter/pagination, suspend/reactivate, reset password,
     create moderator with the provider dropdown.
   - Providers: deactivate/reactivate a provider; show notifications.
   - Bookings: filters, pagination, user name/email, local times.
   - Reports: open list, dismiss/hide/delete; direct hide/delete.
   - Analytics: confirmed vs completed split, revenue per provider.
   - Audit logs: the admin actions you just performed.
4. **Session/lockout**: show the U4 lock message (after reapply) or trigger 5
   failed logins on a throwaway user; show 401/session-expiry redirect.
5. **Swagger**: show the auth/admin/report endpoints.

## 7. Likely evaluator questions

- **Why cookies?** ACC-19: httpOnly/Secure/SameSite; tokens cannot be read by JS.
- **How does refresh work?** Rotating refresh token; only its hash is stored; old
  refresh tokens stop working.
- **How is the backend protected?** Global guard + `@Roles`; UI guards are only UX.
- **How is lockout implemented?** Atomic failed-attempt counter and `lockUntil`;
  5 failures = 15 minutes; success resets.
- **How do you stop double booking?** Atomic seat/room inventory updates and
  unique room-night indexes.
- **Why EGP but USD itinerary?** PAY-04 platform currency is EGP for bookings;
  itinerary entries keep their own currency and convert to the owner’s preferred
  currency.
- **Why is there demo data next to eval data?** Add-only seeding was chosen to
  avoid deleting existing records.
- **What is audited?** Suspensions, reactivations, moderator creation, provider
  changes, content hide/delete, report dismiss.
- **What is not implemented?** Email verification, email password reset, email
  notifications, flight change, seat selection, attaching bookings to itinerary
  days. Do not claim them.

## 8. During the evaluation

- Use the prepared accounts from `backend/eval-credentials.local.txt`.
- If U4/HOLD-F5/S1 expire before they are tested, rerun the reapply script.
- Do not redeploy the backend or frontend during the slot.
- If a timer row is skipped, the rest of the app is unaffected.
- After the evaluation, optionally remove only evaluation data:

  ```bash
  cd backend
  EVAL_DATE=2026-12-12 node scripts/reset-evaluation.mjs
  ```

## 9. Submission

- Zip: `../Travel-Platform-Submission.zip` (no node_modules, no `.env`, no
  credentials, no backups, no `.git`).
- GitHub repository contains the full commit/PR history.
- Account list: `backend/eval-credentials.local.txt` (private).
