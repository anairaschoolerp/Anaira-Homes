# ANAIRA HOMES

A property rental discovery and enquiry marketplace by Anaira.

## Product scope
- Responsive public website and Android app (Capacitor).
- Initial launch: Kullu–Manali, Himachal Pradesh; designed for India-wide expansion.
- Hybrid monetization: free listings and enquiries, configurable owner/dealer subscriptions, featured listings.
- Separate customer, owner/dealer, and super-admin experiences.

## Technology
- Next.js App Router + React + TypeScript
- Supabase: PostgreSQL, Auth, Storage, Realtime, Edge Functions
- Capacitor for Android
- Vercel hosting
- Google Maps integration (planned)
- Razorpay payments (planned)

## Repository status
This repository is the project foundation. Features must be marked complete only after UI, database, authorization, and end-to-end verification.

## Local development
Requirements: Node.js LTS and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Environment
Only public Supabase URL and publishable/anon key may use `NEXT_PUBLIC_`. Never expose Supabase service-role or secret keys in browser code.

## Project documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Security](docs/SECURITY.md)
- [Database status](supabase/README.md)

## Product invariants
1. Owner verification and property verification are separate.
2. Property lifecycle and availability are separate.
3. A rented/unavailable property must not accept fresh enquiries.
4. Customer enquiries and contact details are private to the customer, authorized owner/dealer, and authorized administrators.
5. All exposed database tables require RLS and explicit policies.
6. Do not drop or recreate existing Supabase objects without schema inspection and approval.
