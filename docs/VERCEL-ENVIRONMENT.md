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

## Supabase Auth URL configuration

In Supabase Dashboard → Authentication → URL Configuration:

- Set **Site URL** to the actual deployed ANAIRA HOMES domain.
- Add the exact callback URL to **Redirect URLs**: `https://YOUR-DEPLOYED-DOMAIN/auth/callback`.
- For local development, also allow `http://localhost:3000/auth/callback`.
- If Vercel Preview deployments are used, add the required preview callback pattern explicitly and keep it limited to the project's preview domains.

The sign-up confirmation and password-reset flows return through `/auth/callback`. A correct Vercel environment variable alone does not automatically add a Supabase redirect URL to the allowlist.
