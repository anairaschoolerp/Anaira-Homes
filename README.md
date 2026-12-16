# ANAIRA HOMES

A property rental discovery and enquiry marketplace by Anaira.

## Product scope
- Responsive public website and Android app (Capacitor).
- Stay rentals plus a separate bike, scooter and electric two-wheeler rental marketplace.
- Initial launch: Kullu–Manali, Himachal Pradesh; designed for India-wide expansion.
- Hybrid monetization: free listings and enquiries, configurable owner/dealer subscriptions, featured listings.
- Separate customer, owner/dealer, and super-admin experiences.

## Technology
- Next.js App Router + React + TypeScript
- Supabase: PostgreSQL, Auth, Storage, Realtime, Edge Functions
- Capacitor for Android
- Vercel hosting
- Google Maps integration (planned)
- Razorpay payments (vehicle checkout code integrated; activation requires production credentials and webhook setup)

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

## Vehicle rental module
- Public discovery: `/vehicles` and `/vehicles/[slug]`.
- Partner studio: `/owner/vehicles/new`, `/owner/vehicles/bookings`, and `/owner/vehicles/availability`.
- Admin verification: `/admin/vehicles`.
- Customer bookings and inspection acknowledgements: `/account`.
- Vehicle inventory, documents, availability, pricing, bookings, payments, inspections, damage reports and maintenance use separate tables from property inventory.
- Vehicle publishing is blocked until RC, insurance, PUC, applicable permit, partner and vehicle verification requirements pass.
- Booking creation checks overlapping bookings and blocked periods inside a serialized database function. Rental price is calculated server-side (hourly, six-hour, daily, weekly and monthly rates) and stored as a pricing snapshot. Customer date-time inputs and partner availability blocks are interpreted as India Standard Time.
- Pickup/return inspections require partner submission and customer acknowledgement.

### Server-only payment configuration
Set these on the Vercel project for Production and Preview when enabling vehicle checkout:
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)

Configure the Razorpay webhook URL as `/api/vehicles/razorpay-webhook` and subscribe to `payment.captured`. Test with Razorpay test-mode credentials before switching to live mode. Checkout remains unavailable until all server-side variables are configured.
