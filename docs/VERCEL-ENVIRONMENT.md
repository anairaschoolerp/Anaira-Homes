# ANAIRA HOMES — Vercel environment setup

Open Vercel → ANAIRA HOMES project → Settings → Environment Variables.

Add these variables for Production, Preview and Development:

- `NEXT_PUBLIC_SUPABASE_URL` = `https://rraljemjlcajdfdgwvay.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = copy the **Publishable key** (`sb_publishable_...`) from Supabase Dashboard → Connect → API keys.
- `NEXT_PUBLIC_SITE_URL` = the deployed ANAIRA HOMES URL.

Save the variables and redeploy the latest commit. If you change an environment variable later, redeploy again.

For local development, copy `.env.example` to `.env.local` and paste the publishable key there.

Security:
- `.env.local` is ignored by Git. Do not commit real credentials.
- Never expose Supabase secret/service_role keys in a browser or a `NEXT_PUBLIC_` variable.
- The publishable key is designed for public client use; database RLS is still required.
- No real Supabase key is included in this repository.
