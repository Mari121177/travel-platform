# Deployment guide

Recommended, lowest-risk setup:

- **Frontend (Next.js)** on **Vercel** — native Next.js hosting, automatic HTTPS.
- **Backend (NestJS)** on **Render** — Node web service defined by `render.yaml`.
- **Database** stays on the existing **MongoDB Atlas** cluster.

The browser only talks to the Vercel domain. Next.js rewrites `/api/*` and
`/uploads/*` to the Render backend (`BACKEND_URL`), so cookies stay first-party
and no CORS configuration is needed in the browser.

```
Browser -> Vercel (Next.js) --/api/*, /uploads/*--> Render (NestJS) -> MongoDB Atlas
                            <-- Set-Cookie ---------
```

## 1. Prerequisites

- GitHub repository pushed to `main` (the release branch).
- MongoDB Atlas connection string with network access `0.0.0.0/0` (or the
  Render egress IPs).
- Stripe **test** keys: publishable key, secret key, webhook secret.
- Optional: `FXRATES_API_KEY` for live exchange rates (cached rates are used
  if it is missing or unavailable).

## 2. Backend on Render

1. Render dashboard -> **New** -> **Blueprint** -> select this repository.
   Render reads `render.yaml` and creates `travel-platform-api`.
2. Fill the `sync: false` environment variables:

   | Key | Value |
   | --- | --- |
   | `MONGODB_URI` | Atlas connection string |
   | `JWT_SECRET` | long random string |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | seeded admin account |
   | `FXRATES_API_KEY` | your key, or leave empty |
   | `STRIPE_SECRET_KEY` | `sk_test_...` |
   | `STRIPE_WEBHOOK_SECRET` | from step 4 |
   | `FRONTEND_URL` | `https://<your-app>.vercel.app` |

   `COOKIE_SECURE=true` and `PLATFORM_CURRENCY=USD` are set by the blueprint.
3. Deploy. Check `https://<service>.onrender.com/api/airports` returns JSON.
4. **Uploads:** the free plan has an ephemeral disk, so uploaded images are lost
   on redeploy. On a paid instance, mount a disk and set `UPLOADS_DIR` to its
   mount path (see the commented lines in `render.yaml`).

## 3. Frontend on Vercel

1. Vercel -> **Add New Project** -> import the same repository.
2. **Root Directory:** `frontend`.
3. Framework preset: **Next.js** (build `npm run build`, output auto-detected).
4. Environment variables:

   | Key | Value |
   | --- | --- |
   | `BACKEND_URL` | `https://<service>.onrender.com` |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-app>.vercel.app` |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` |
   | `NEXT_PUBLIC_PLATFORM_CURRENCY` | `USD` |

5. Deploy. Open the Vercel URL and confirm the landing page and Swagger proxy
   (`https://<your-app>.vercel.app/api/docs`) work.

## 4. Stripe webhook

In Stripe Dashboard (test mode) -> Developers -> Webhooks -> **Add endpoint**:

- Endpoint URL: `https://<service>.onrender.com/api/payments/webhook`
- Events:
  - `payment_intent.succeeded`
  - `payment_intent.payment_failed`
  - `payment_intent.canceled`

Copy the signing secret into `STRIPE_WEBHOOK_SECRET` on Render and redeploy.

For local testing, use the Stripe CLI:

```bash
stripe login
stripe listen --forward-to localhost:3000/api/payments/webhook
# copy the printed whsec_... into backend/.env as STRIPE_WEBHOOK_SECRET
```

## 5. Post-deploy smoke test

1. Register a traveler, log in, confirm the cookie is `HttpOnly`/`Secure`.
2. Search a flight, hold it, pay with test card `4242 4242 4242 4242`.
3. Confirm the booking, download the e-ticket, cancel it, check refund status.
4. Search a hotel, book a room, pay, view the reservation.
5. Create an itinerary, add a day/activity/budget, export the PDF.
6. Create a blog post, comment, like, report it as another user.
7. Log in as admin: accounts, providers, bookings (local times), reports,
   analytics, audit logs.
8. Log in as airline/hotel moderator: own provider pages only; reply to a review.
9. Check a mobile viewport (375 px) for navigation, tables and forms.

## Rollback

- Vercel: **Deployments** -> previous deployment -> **Promote to Production**.
- Render: **Events** -> previous deploy -> **Redeploy**.
