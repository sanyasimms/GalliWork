# GalliWork — User Action Checklist

This document lists everything **you** need to do personally for external
integrations, accounts, and deployment. Nothing here is required for the
current frontend — everything runs on mock data today.

Status legend: **NOW** = needed soon · **LATER** = needed in a future phase ·
**WAIT** = only when the related feature is built.

---

## 1. External API keys required

| # | Service | Needed for | Status | Cost | Website | Where it goes |
|---|---------|-----------|--------|------|---------|---------------|
| 1 | SMS/OTP provider (e.g. MSG91, Twilio, Fast2SMS) | Phone OTP login (`/api/auth/send-otp`, `/verify-otp`) | LATER (Phase 5 backend) | Free tier exists (MSG91/Fast2SMS have free/dev credits) | https://msg91.com · https://www.twilio.com · https://www.fast2sms.com | Backend `.env` as `SMS_API_KEY`, `SMS_SENDER_ID` |
| 2 | Maps provider (Mapbox or Google Maps) | Real map view in Discover, Pin My Spot picker, live tracking | LATER | Free tier exists (Mapbox ~50k loads/mo free; Google $200/mo credit) | https://www.mapbox.com · https://mapsplatform.google.com | Frontend `.env` as `VITE_MAPS_TOKEN` |
| 3 | WhatsApp Business API provider (e.g. Interakt, AiSensy, WATI, or Meta Cloud API) | Job alerts & accept/decline links via WhatsApp | WAIT | Paid (varies; Meta Cloud API has free tier within limits) | https://www.interakt.shop · https://aisensy.com · https://developers.facebook.com | Backend `.env` |
| 4 | Object storage (Cloudinary, AWS S3, or Cloudflare R2) | Worker/shop photos, identity documents | LATER | Free tiers exist (Cloudinary 25GB; R2 10GB) | https://cloudinary.com · https://aws.amazon.com/s3 · https://www.cloudflare.com/products/r2 | Backend `.env` |

**Do NOT create any of these keys yet.** The frontend uses mocks; the backend
does not exist yet. Revisit this table at Phase 5.

## 2. Accounts you need to create

| # | Account | Needed for | Status | Cost | Website | Steps |
|---|---------|-----------|--------|------|---------|-------|
| 1 | GitHub | Source control & CI | NOW (optional) | Free | https://github.com | `git init` already local; create repo → `git remote add origin <url>` → push |
| 2 | MongoDB Atlas | Worker profiles, GeoJSON pins, reviews | LATER | Free tier (M0, 512MB) | https://www.mongodb.com/cloud/atlas | Sign up → create free cluster → create DB user → whitelist IP `0.0.0.0/0` for dev → copy connection string |
| 3 | PostgreSQL host (Neon, Supabase, or Render Postgres) | Users, bookings, payments, chat, audit logs | LATER | Free tiers exist (Neon 0.5GB; Supabase free) | https://neon.tech · https://supabase.com | Sign up → create project → copy `DATABASE_URL` |
| 4 | Vercel | Frontend hosting | LATER | Free hobby tier | https://vercel.com | Import GitHub repo → framework auto-detected (Vite) → deploy |
| 5 | Render | FastAPI backend hosting | LATER | Free tier (sleeps on idle) | https://render.com | New → Web Service → connect repo → start command `uvicorn main:app` |
| 6 | Docker Desktop | Local containerized dev (optional) | LATER | Free for personal use | https://www.docker.com/products/docker-desktop | Install → verify `docker --version` |

## 3. Services to register for

- **OTP/SMS gateway** — only when backend auth is built (see #1.1).
- **Maps SDK** — only when real maps replace the mock `MapView` SVG.
- **WhatsApp Business** — Meta Business verification may be required for the
  Cloud API; third-party providers (Interakt/AiSensy) simplify this but cost money.
- **Domain name** (optional) — e.g. `galliwark.in` via any registrar (~₹500–800/yr).
  Only needed at deployment time.

## 4. Database configuration required

Two databases per the PRD:

- **MongoDB** — worker profiles, service listings, GeoJSON pins,
  subscription configs, reviews/vouches. Needs a `2dsphere` index on worker
  location for nearby queries.
- **PostgreSQL** — users, bookings, booking status history, payment records,
  chat messages, subscription execution logs, notifications, audit logs.

Both are **LATER** (Phase 5). For now all data lives in `src/data/*.js` +
`localStorage` via `AppContext`.

## 5. Environment variables to add (later)

Frontend (`.env`, never commit):

```
VITE_API_BASE_URL=http://localhost:8000
VITE_MAPS_TOKEN=<mapbox/google token>
```

Backend (`.env`, never commit):

```
MONGODB_URI=<atlas connection string>
DATABASE_URL=<postgres connection string>
JWT_SECRET=<long random string>
SMS_API_KEY=<provider key>
SMS_SENDER_ID=<approved sender id>
WHATSAPP_TOKEN=<provider token>
STORAGE_BUCKET=<cloudinary/s3 bucket>
CORS_ORIGINS=http://localhost:5173
```

Generate `JWT_SECRET` yourself with e.g. `python -c "import secrets; print(secrets.token_hex(32))"`.

## 6. Software to install

| Software | Status | Website |
|----------|--------|---------|
| Node.js 20+ | Already installed (v26 confirmed) | https://nodejs.org |
| Python 3.12+ | Already installed | https://python.org |
| Git | Already installed | https://git-scm.com |
| Docker Desktop | LATER (optional) | https://docker.com |
| Postman or Bruno | Optional, for API testing in Phase 5 | https://postman.com / https://usebruno.com |

## 7. Permissions to grant

- Browser **geolocation** permission — requested at runtime by the app when
  real location detection is added (currently mocked).
- Browser **notifications** — for push notifications (Phase 5+).
- MongoDB Atlas IP whitelist — `0.0.0.0/0` for development only; restrict in prod.

## 8. Paid services (none required now)

All current integrations are free or mocked. Future costs to be aware of:

- WhatsApp Business API — paid per conversation (varies by provider/country).
- SMS OTP — paid per SMS after free credits (MSG91 ~₹0.10–0.20/SMS in India).
- Domain + hosting — optional, ~₹500–1000/yr.
- **Nothing will be purchased without your explicit approval.**

## 9a. Design assets (homepage redesign — no action needed)

The navy/cream homepage uses **no paid assets**: category "illustrations" are
consistent Lucide icons on pastel tiles (`src/components/ui/CategoryArt.jsx`),
and worker avatars are initials-based (`Avatar`). If you later want real
photography/illustrations, free sources include Unsplash (https://unsplash.com)
and unDraw (https://undraw.co) — download and place in `public/images/`, then
reference them in the components. No API keys required for either.

## 9. Deployment configuration (later)

- Frontend → Vercel (auto-deploys from GitHub on push).
- Backend → Render (Docker or native Python).
- Add `vercel.json`/`render.yaml` when ready; set env vars in each dashboard.
- Enable branch protection on `main` once the repo is on GitHub.

---

## Current status

- [x] Frontend scaffolded (React + Vite + Tailwind)
- [x] Mock data layer (`src/data/*`, `AppContext` + localStorage)
- [x] Customer, worker and admin dashboards (Phases 1–4, all mocked)
- [ ] Backend (FastAPI) — not started
- [ ] Real auth (OTP + JWT) — not started
- [ ] Databases — not started
- [ ] Maps, chat realtime, WhatsApp/SMS, payments — all mocked
