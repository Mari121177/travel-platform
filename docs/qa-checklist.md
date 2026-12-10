# Milestone 2 — full application review checklist

Use this after both servers are running (or against the deployed URLs).
Tick each item; note the page and what failed.

## 0. Environment

- [ ] `backend/.env` has `MONGODB_URI`, `JWT_SECRET`, `ADMIN_*`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `COOKIE_SECURE`.
- [ ] `frontend/.env.local` has `BACKEND_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_PLATFORM_CURRENCY`.
- [ ] Backend: `npm run start:dev` (port 3000). Swagger at `/api/docs`.
- [ ] Frontend: `npm run dev` (port 3001).
- [ ] Stripe CLI forwarding to `/api/payments/webhook` (local payments).

## 1. Guest

- [ ] Landing page, navigation, footer; no console errors.
- [ ] Flight search: one-way, round-trip, passenger types, cabin filter, price filter (min > max shows an error), sort by price/duration/departure.
- [ ] Flight details: local departure/arrival times, cabins, seats remaining, baggage, cancellation policy.
- [ ] "Book" as guest redirects to login and returns to the booking afterwards.
- [ ] Hotel search: city/country, dates, guests/rooms, price + rating filters, sort.
- [ ] Hotel details: photos, amenities, check-in/out, policy, rating, reviews; rooms for dates.
- [ ] Public itineraries: search, filters, open detail (author, days, activities, budget, transport, images), report requires login.
- [ ] Blog: list/search/tags/author, post page, comments, likes; report requires login.
- [ ] Legacy `/authors/<id>` redirects to `/blog/author/<id>`.
- [ ] Direct URL to a protected page redirects to login.

## 2. Traveler

- [ ] Register: invalid email, weak password, missing consent show inline errors; duplicate email shows inline on the email field.
- [ ] Login/logout; 5 wrong passwords locks for 15 minutes; suspended account message.
- [ ] Profile: edit name/phone/currency; change password; deactivate blocked with upcoming confirmed bookings.
- [ ] Flight booking: passenger DOB/type validation (infant <2, child 2–11, adult 12+), at most as many infants as adults, extra bags, summary, policies acceptance, Stripe payment, confirmation, e-ticket PDF (round-trip shows both legs in local time).
- [ ] My flight bookings: Upcoming/Past/Cancelled, local times, details, cancel with refund preview, refund status Pending/Refunded/Failed.
- [ ] Hotel booking: multiple rooms in one reservation, guest assignment, policies, payment, confirmation.
- [ ] My hotel bookings: groups, details, cancel whole reservation, refund status; review after completed stay (1–5 + comment ≤1000), edit/delete.
- [ ] Itinerary: create/edit title/countries/start date; add/delete/reorder days (≤60); city groups with subtotals; activities + images; budget entries; transport costs; FX totals with rate date; public/private; PDF export; clone public itinerary (credit shown, images copied); hotels/flights per city group (multi-airport destination).
- [ ] Blog: draft/publish, edit/delete own, up to 5 tags, images (JPG/PNG ≤5 MB), comments (≤500), like once, attach itinerary.
- [ ] Favourites: hotels + public itineraries, view list.
- [ ] Notifications: unread count, list, mark as read; booking/cancellation/refund/schedule-change/provider notifications.
- [ ] Report a post, comment, hotel review and public itinerary; second report of the same item is rejected.

## 3. Airline moderator

- [ ] Only own airline/profile/policies; cannot open another provider's data.
- [ ] Create/edit flight (airports from reference data, local times, duplicate rule); cabins, prices, baggage, cancellation tiers.
- [ ] Flight list/details use local airport times.
- [ ] Edit flight: airports locked once any booking exists; seats cannot drop below booked+held; time change notifies confirmed passengers.
- [ ] Cancel flight: hidden from search, confirmed bookings cancelled with 100% refund, holds released, notifications.
- [ ] Per-flight bookings: references, passengers, cabin, seats (infants excluded), status; CSV export.

## 4. Hotel moderator

- [ ] Only own hotel; dashboard/profile/rooms/availability/reservations.
- [ ] A deactivated hotel still opens for its moderator.
- [ ] Add/edit room, open availability ranges, block dates, deactivate/delete rules.
- [ ] Status calendar Available/Booked/Blocked.
- [ ] Reservations list with Completed filter; guest shown as "Deleted user" when deactivated.
- [ ] Guest reviews page: reply/edit reply (HTL-26).

## 5. Administrator

- [ ] Seeded admin login only (no admin self-registration).
- [ ] Accounts: search, filter by role/status, pagination; suspend/reactivate users and moderators; admin password reset.
- [ ] Create moderator linked to a provider (provider ID input today).
- [ ] Providers: deactivate/reactivate hotel/airline; affected users get notifications; confirmed bookings remain valid.
- [ ] Bookings: flight + hotel, filters (type/status/booked date/travel date), pagination beyond 100, flight times in airport-local time.
- [ ] Reports: list open reports, dismiss/hide/delete; hidden content visible to author/admin only; audit entry created.
- [ ] Direct hide/delete for post/comment/review/itinerary.
- [ ] Audit logs: suspensions, deletions, provider changes.
- [ ] Analytics: bookings/revenue per provider over a period.

## 6. Cross-cutting

- [ ] All lists >10 rows paginate (10/page).
- [ ] Destructive actions ask for confirmation.
- [ ] Loading, empty and error states everywhere (no blank screens).
- [ ] Field-level validation on every form.
- [ ] No tokens in `localStorage`/`sessionStorage`; cookies are `HttpOnly` (Secure on HTTPS).
- [ ] Session idle expiry returns to login.
- [ ] Responsive: 375 px, 768 px, desktop; menus, tables, forms usable.
- [ ] Consistent purple theme, typography, spacing.
- [ ] Refresh protected pages after logout -> redirect to login.

## 7. Data / demo readiness

- [ ] Remove test flights MS901–MS912/MS951, test booking FB-T6FKR4 and stray test users.
- [ ] Keep/prepare demo hotels with rooms, availability, photos and policies.
- [ ] Prepare demo flights across a few routes with all cabin classes.
- [ ] Prepare a few public itineraries and blog posts with images.
- [ ] Confirm the seeded reference data (countries, cities, airports, currencies) is present.

## 8. Known deferred bonus items

- ACC-02 email verification, ACC-07 forgot password, GEN-01-B email notifications (need SMTP).
- FLT-27 flight change, FLT-28 seat selection.
- ITN-27 attach confirmed bookings to itinerary days.
