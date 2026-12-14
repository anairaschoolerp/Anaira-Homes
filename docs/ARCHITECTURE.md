# ANAIRA HOMES Architecture

ANAIRA HOMES is a standalone rental discovery and enquiry marketplace, separate from Anaira Stays.

- Web: Next.js App Router, React, TypeScript.
- Android: Capacitor shell with native adapters.
- Backend: Supabase PostgreSQL, Auth, Storage, Realtime and Edge Functions.
- Hosting: Vercel. Maps: Google Maps. Payments: Razorpay.

Domain modules: identity/roles; locations/categories; owner/dealer business verification; property listings/media/availability; enquiries/visits; subscriptions/payments/featured placement; moderation/reports/notifications/audit; SEO/CMS.

Roles: customer, owner, dealer, admin and super_admin. Authorization must be server-side and enforced by RLS.

Invariants: owner verification is independent of property verification; listing lifecycle is independent from availability; unavailable/rented properties reject new enquiries; owner/dealer access is scoped to their own business; customer enquiries and contact details are private; public search returns approved, published and available listings only.

Data flow: browser/Android -> Next.js -> Supabase Data API using publishable key + user JWT -> Postgres RLS. Secrets remain server-only.