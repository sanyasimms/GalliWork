# GalliWork API — Frontend Integration Reference

Base URL (local dev): `http://localhost:8000/api/v1`
Interactive docs: `http://localhost:8000/docs` (Swagger — use **Authorize** → paste JWT)

## Authentication

- `POST /auth/register` — `{full_name, phone, password (min 8), email?, role: "customer"|"worker"}` → 201 User
- `POST /auth/login` — `{identifier (phone OR email), password}` → `{access_token, token_type, user_id}`
- `GET /auth/me` — current user (protected)

**Send on every protected request:**
```
Authorization: Bearer <access_token>
```

Roles: `customer`, `worker`, `admin`. Admin accounts cannot self-register.

## Error format

```json
{"detail": "Human-readable message"}
// or validation:
{"detail": [{"type": "...", "loc": ["body","field"], "msg": "..."}]}
```

Status codes: 200 OK · 201 Created · 204 No Content · 401 unauthenticated · 403 wrong role · 404 not found/not owner · 409 conflict/invalid state · 422 validation.

## Catalog (public read, admin write)

- `GET /categories` → active categories `[{id,name,slug,description,icon,is_active,created_at}]`
- `GET /categories/{id}` · `GET /categories/{id}/services`
- `POST /categories` (admin) `{name,slug,description?,icon?,is_active?}`
- `PATCH /categories/{id}` (admin) — partial fields
- `DELETE /categories/{id}` (admin) → soft-delete (`is_active:false`)
- `GET /services` · `GET /services?category_id=` · `GET /services/{id}`
- `POST /services` (admin) `{category_id,name,description?,is_active?}`
- `PATCH /services/{id}` · `DELETE /services/{id}` (admin, soft-delete)

## Workers

Public (verified workers only):
- `GET /workers?q=&service_id=&category_id=&locality=&page=&page_size=(≤50)` → `{items,total,page,page_size}`
- `GET /workers/{id}` → `{id,display_name,business_name,bio,profile_image,experience,average_rating,total_reviews}`
- `GET /workers/{id}/services` → `[{service_id,service_name,category_name,price,pricing_type,description}]`
- `GET /workers/{id}/locations` → service-area fields for all; house detail only when `is_public`

Worker (role=worker, own profile only):
- `POST /workers/profile` `{display_name,business_name?,bio?,profile_image?,experience?}` → 201
- `GET/PATCH /workers/profile/me`
- `GET/POST /workers/profile/me/services` · `PATCH/DELETE /workers/profile/me/services/{id}`
  - POST `{service_id,price>0,pricing_type("per task"|"per visit"|"per hour"|"per sq ft"),description?,is_available?}`
  - DELETE = soft (`is_available:false`)
- `GET/POST /workers/profile/me/locations` · `PATCH/DELETE /workers/profile/me/locations/{id}`
  - `{label,house_flat_room?,building?,floor?,street?,locality?,landmark?,instructions?,city?,state?,pincode?(6 digits),latitude?,longitude?,service_radius_km(1–100),service_mode:"visits_customer"|"customers_visit_shop"|"both",is_primary,is_public}`
  - Only one `is_primary` enforced automatically; deleting primary promotes oldest remaining.

## Addresses (role=customer, own only)

- `GET /addresses` (default first) · `POST /addresses` · `GET/PATCH/DELETE /addresses/{id}` · `PATCH /addresses/{id}/default`
- Fields: `label,house_flat_room?,building?,floor?,street?,locality?,landmark?,instructions?,city*,state*,pincode?(6 digits),latitude?,longitude?,is_default`
- First address auto-becomes default; setting a new default unsets others.

## Cart & Checkout (role=customer)

- `GET /cart` → `{id,items[],total,item_count}` — items enriched: `unit_price` always from DB
- `POST /cart/items` `{worker_service_id,quantity?(1–20),details?{}}` → 201; duplicate → 409
- `PATCH /cart/items/{id}` `{quantity?,details?}` · `DELETE /cart/items/{id}` · `DELETE /cart`

**Checkout:** `POST /bookings/checkout`
```json
{
  "cart_item_ids": ["<uuid>"],
  "address_id": "<uuid|null>",
  "instructions": "optional",
  "booking_type": "instant|scheduled",
  "scheduled_for": "ISO datetime (required if scheduled, must be future)",
  "payment_method": "cash|upi",
  "idempotency_key": "client-generated, optional"
}
```
→ 201 Order `{order_number,total_amount,payment_method,payment_status,bookings[]}` — one booking per worker, price snapshots stored. Retrying with same `idempotency_key` returns the same order. `payment_status` stays `pending` (no gateway).

## Bookings

- `GET /bookings` — customer sees own; worker sees assigned (limit ≤200)
- `GET /bookings/{id}` — owner customer or assigned worker only
- `PATCH /bookings/{id}/cancel` — customer, pending only
- `PATCH /bookings/{id}/accept|reject` — assigned worker, pending only
- `PATCH /bookings/{id}/complete` — assigned worker, accepted only
- Statuses: `pending→accepted|rejected|cancelled`, `accepted→completed`; rest terminal → 409.

## Notifications (any authenticated user, own only)

- `GET /notifications?unread_only=&ntype=&page=&page_size=(≤50)` → `{items,total,unread_count,page,page_size}`
- `GET /notifications/unread-count` · `GET /notifications/{id}`
- `PATCH /notifications/{id}/read` · `PATCH /notifications/read-all`
- `DELETE /notifications/{id}` · `DELETE /notifications`
- Types: `booking_created,booking_accepted,booking_rejected,booking_cancelled,booking_completed,worker_registered,verification_requested,chat_message`

## Chat (booking participants only)

- `GET /conversations` → `[{id,booking_id,booking_number,booking_status,other_name,other_role,last_message_at,last_message_preview,unread_count,can_send,created_at}]`
- `GET /conversations/unread-count`
- `GET /conversations/{id}` · `GET /conversations/{id}/messages?page=&page_size=(≤100)`
- `POST /conversations/{id}/messages` `{content(1–2000)}` → 201; blocked (409) when booking is `completed|rejected|cancelled` (read-only history)
- `PATCH /conversations/{id}/read`

## Field-name mapping notes (frontend → API)

| Frontend | API |
|---|---|
| `serviceMode: visit/shop/both` | `visits_customer/customers_visit_shop/both` |
| `rateUnit` | `pricing_type` |
| `active` | `is_active` |
| `read` | `is_read` |
| booking `BW-xxxx` ids | UUIDs + `booking_number` |
| category `id` (slug) | UUID `id` + `slug` field |
