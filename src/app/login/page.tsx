import Link from "next/link";
import { signInAction } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const errors: Record<string,string> = {
  missing:"Email and password are required.",
  invalid:"Email or password is incorrect.",
  config:"Authentication is not configured. Please contact support.",
  callback:"Email verification link could not be completed. Please try again.",
};
export default async function LoginPage({searchParams}:{searchParams:Promise<{error?:string;message?:string;next?:string}>}) {
  const params=await searchParams;
  const supabase=await createClient();
  const {data}=supabase ? await supabase.auth.getClaims() : {data:null};
  if(data?.claims) redirect("/account");
  return <main className="auth-shell"><section className="auth-card"><Link className="auth-brand" href="/">ANAIRA <b>HOMES</b></Link><span className="auth-kicker">WELCOME BACK</span><h1>Sign in to your space.</h1><p>Access saved homes, enquiries and your account.</p>
    {params.error && <div className="auth-alert" role="alert">{errors[params.error] ?? "Unable to sign in. Please try again."}</div>}
    {params.message==="confirm" && <div className="auth-success">Check your email to confirm your account, then sign in.</div>}
    <form action={signInAction} className="auth-form"><input type="hidden" name="next" value={params.next ?? "/account"}/><label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label><label>Password<input name="password" type="password" autoComplete="current-password" required placeholder="Your password"/></label><button type="submit">Sign in <span>→</span></button></form>
    <div className="auth-links"><Link href="/forgot-password">Forgot password?</Link><span>New to ANAIRA HOMES? <Link href="/signup">Create account</Link></span></div><Link className="auth-admin" href="/admin/login">Super Admin sign in ↗</Link><Link className="auth-back" href="/">← Back to homepage</Link></section></main>;
}
