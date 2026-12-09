# GalliWork

GalliWork is a planned responsive website for discovering and booking trusted neighborhood service providers. It connects residents with local workers such as ironing vendors, tailors, plumbers, electricians, maids, and carpenters—with a focus on recurring small tasks and zero platform commission. The current project scope is a website accessed in a browser; native mobile apps and installable PWA features are out of scope for now.

 feat/postgresql-production-readiness
**Project status:** The FastAPI backend includes phone OTP authentication, worker discovery, one-off and recurring bookings, reviews and neighbor vouches, with PostgreSQL deployment support and SQLite for local development. Identity verification and deployment remain planned.

 **Project status:** The FastAPI backend includes local user persistence, Twilio Verify phone OTP authentication, worker profiles, availability, nearby discovery, one-off bookings, recurring-plan scheduling, reviews, same-locality neighbor vouches, and opt-in worker SMS order alerts. SMS alerts require separate Twilio Messaging credentials; identity verification and deployment remain planned.


## The problem

Finding reliable nearby help often depends on word of mouth, while independent neighborhood workers have limited ways to reach new customers. GalliWork aims to make local services easier to find and book without taking a commission from workers.

## Planned features

- **Nearby discovery:** Find workers within a 2–5 km area, with location pins for street-side vendors.
- **Two booking flows:** Request pickups for ironing and tailoring, or schedule home visits for repair services.
- **Recurring plans:** Set up every-two-day, every-three-day, or weekly services; pause or skip a cycle when needed.
- **Worker-first tools:** Let workers update availability, manage their service location, and opt in to SMS job alerts.
- **Trust and safety:** Support ratings, neighbor vouches, and privacy-conscious identity verification.
- **Direct payment:** Pay workers directly by UPI or cash, with no platform commission.

## Planned technology

| Area | Technologies |
| --- | --- |
| Frontend | React, HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| Data | PostgreSQL (deployment), SQLite (local development) |
| Packaging and testing | Docker, Postman |
| Deployment | Vercel or Netlify (frontend), Render (backend) |

## Architecture overview

```text
React website
   │ REST / JSON
   ▼
FastAPI backend
   ├── Authentication and role management
   ├── Worker discovery and location pins
   ├── Bookings and recurring subscriptions
   └── PostgreSQL in deployment / SQLite for local development
```

The API supports PostgreSQL for deployment and SQLite for local development; it does not require a separate MongoDB database.

## MVP roadmap

1. **Foundation:** Set up the API, database schemas, phone OTP authentication, and onboarding.
2. **Discovery:** Build worker availability, location pinning, identity verification, and nearby search.
3. **Bookings:** Add pickup and scheduled-visit flows, plus recurring plans with pause and skip controls.
4. **Trust and launch preparation:** Add Docker packaging, API testing, and deployment.

## Success measures

- Median time from opening the app to placing a request: under 3 minutes.
- Retention of recurring plans after 30 days.
- Worker acceptance rate within 10 minutes.
- Average number of neighbor vouches per verified worker in a local area.

## Contributing

This project is at the MVP planning and development stage. Contributions and feedback are welcome. Please open an issue to discuss a significant change before submitting a pull request.
