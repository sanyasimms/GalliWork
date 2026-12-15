# GalliWork — Multi-Vendor Marketplace Architecture

GalliWork is a zero-commission hyperlocal services marketplace with **three
distinctly separated interfaces** sharing one data layer, inspired by the
Swiggy model (customer app / restaurant partner app / admin panel).

---

## 1. The three portals

| Portal | Base URL | Audience | Layout |
|--------|----------|----------|--------|
| **Customer website** | `/` (+ `/customer/*`) | Residents booking local services | Public header/footer + customer dashboard sidebar |
| **Partner portal** (workers/vendors) | `/partner` | Service providers running their business | `DashboardLayout role="worker"` — "GalliWork Partner" navy sidebar |
| **Admin panel** | `/admin` | Platform operators | `DashboardLayout role="admin"` — "GalliWork Admin" navy sidebar |

Each portal has its own navigation, branding subtitle, login experience and
home route. They share the navy/cream design system and `AppContext` data —
no duplicated business logic.

## 2. Route architecture

```
/                       Customer website (PublicLayout: SiteHeader + SiteFooter)
  /discover  /categories  /price-estimator  /emergency  /workers/:id
  /signup  /login                                  ← customer auth (public)

/customer/*             Customer portal — RequirePortal(customer) → /login
  /customer              overview        /customer/bookings[/:id]
  /customer/favourites   /customer/subscriptions  /customer/locations  /customer/profile

/partner/*              Partner portal — RequirePortal(worker) → /partner/login
  /partner/login  /partner/signup                  ← worker auth (standalone)
  /partner              overview        /partner/profile  /partner/services
  /partner/availability /partner/pin   /partner/requests /partner/jobs[/:id]
  /partner/earnings     /partner/subscriptions

/worker/*               Legacy → redirects to /partner

/admin/*                Admin panel — RequirePortal(admin) → /admin/login
  /admin/login                                       ← admin auth (standalone)
  /admin              overview   /admin/users  /admin/workers(verification)
  /admin/categories   /admin/bookings  /admin/subscriptions
  /admin/reviews      /admin/reports   /admin/analytics
```

Layout nesting: `PublicLayout` wraps only the public marketplace.
`DashboardLayout` (sidebar + topbar) wraps each protected portal and receives
the role (`customer` | `worker` | `admin`) which drives its nav, title and
branding.

## 3. Authentication design (current: labelled demo auth)

- `AppContext` holds `users[]` (registry, localStorage `gw-users`),
  `session` (userId, `gw-session`), `authUser`, `register`, `login`,
  `logout`, `demoLogin`, `registerWorkerProfile`.
- Phone + OTP flow is **mocked** (any 10-digit number, OTP `123456` shown as
  hint). Accounts persist in localStorage.
- **`RequirePortal`** (`src/components/RequirePortal.jsx`) guards every
  dashboard route: wrong role → redirected to *their* portal home
  (`PORTAL_HOME` map); no session → portal login page.
- Demo access buttons ("Customer demo" / "Worker demo") on login pages call
  `demoLogin(role)` — clearly labelled, no OTP.
- Admin login is separate: `/admin/login` accepts the labelled demo
  credentials `admin@galliwork.local / admin123`.
- **Workers only ever see their own data**: all worker pages resolve
  `myWorkerId` = the worker record linked to `authUser.userId` (fallback:
  demo worker `w1`). `JobDetail` refuses bookings not assigned to them.
  Customers resolve `myCustomerId` the same way.

### Ready for FastAPI JWT

The guard contract is already backend-shaped: swap `authUser` resolution for
a JWT check (`/api/auth/login`, `/api/auth/refresh`) and keep
`RequirePortal` unchanged. OTP endpoints planned:
`POST /api/auth/send-otp`, `POST /api/auth/verify-otp` (see
`GALLIWORK_USER_ACTIONS.md`).

## 4. Role permissions

| Capability | Customer | Worker | Admin |
|---|---|---|---|
| Browse/discover/book | ✅ | — | — |
| Own bookings, favourites, subs, chat, reviews | ✅ | — | read-only view |
| Own profile, services, rates, availability, pin | — | ✅ own only | — |
| Receive/accept booking requests, job status, earnings | — | ✅ own only | monitor all |
| Worker verification approve/reject | — | — | ✅ |
| Suspend/restore accounts, moderate reviews/reports | — | — | ✅ |
| Category CRUD, analytics | — | — | ✅ |

Cross-portal links are intentionally absent: worker/admin pages contain no
navigation into customer pages; the partner portal has its own job-detail +
chat view (`/partner/jobs/:id`) instead of the customer booking page.

## 5. Shared marketplace data & relationships

Single `AppContext` store (localStorage-backed, swap for API later):

- `users[]` — accounts `{id, role, name, phone}` (demo seeds: c1, w1, admin)
- `workers[]` — vendor profiles `{id, userId?, categories[], services[],
  rate, rateUnit, rating, availability, location, pin, identityVerified…}`
- `bookings[]` — `{id, customerId→users.id, workerId→workers.id,
  categoryId→categories.id, status, payment…}`
- `subscriptions[]`, `reviews[]`, `chatMessages[]`, `notifications[]`,
  `favourites[]`, `locations[]`, `reports[]`, `accountStatus`,
  `moderationLog`, `categories` (persistent store)

**End-to-end flow (all live):**
worker registers → profile hidden from discovery (`w.userId &&
!identityVerified` excluded in `Discover`) → admin approves at
`/admin/workers` → worker appears in Discover → customer books → booking
lands in `/partner/requests` → worker accepts → status chain
requested→accepted→on-the-way→in-progress→completed → customer sees status +
chat → worker records UPI/cash payment → earnings update → review submitted.

## 6. Implemented vs mocked

**Implemented (frontend, functional):** all three portals, protected routes,
role redirects, partner onboarding + verification gate, booking lifecycle,
chat (local), subscriptions, earnings, admin moderation + analytics
(mock-computed), persistent localStorage state.

**Mocked:** OTP/SMS, real auth tokens, maps (SVG), realtime chat, payments
(records only), notifications (local), analytics time-series, image uploads.

## 7. What you need to configure (later — see GALLIWORK_USER_ACTIONS.md)

- MongoDB Atlas + PostgreSQL connection strings (Phase 5)
- SMS/OTP provider key (MSG91/Fast2SMS free tier)
- Optional: maps token, object storage, hosting (Vercel/Render)

Nothing is required now; the frontend runs fully offline.
