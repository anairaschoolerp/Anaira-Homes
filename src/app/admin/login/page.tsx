import Link from "next/link";
import { signInAction } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
export default async function AdminLoginPage({searchParams}:{searchParams:Promise<{error?:string}>}) {
 const params=await searchParams;
 const supabase=await createClient();
 const {data}=supabase ? await supabase.auth.getClaims() : {data:null};
 if(data?.claims) {
   const {data:role}=await supabase!.from("user_roles").select("role").eq("user_id",String(data.claims.sub)).maybeSingle();
   if(role?.role==="super_admin" || role?.role==="admin") redirect("/admin");
   await supabase!.auth.signOut();
 }
 return <main className="auth-shell"><section className="auth-card"><Link className="auth-brand" href="/">ANAIRA <b>HOMES</b></Link><span className="auth-kicker">RESTRICTED ACCESS</span><h1>Administration portal.</h1><p>Authorized ANAIRA HOMES administrators only.</p>{params.error&&<div className="auth-alert">Sign-in failed or this account does not have administrator access.</div>}<form action={signInAction} className="auth-form"><input type="hidden" name="next" value="/admin"/><label>Administrator email<input name="email" type="email" autoComplete="username" required placeholder="Admin email"/></label><label>Password<input name="password" type="password" autoComplete="current-password" required placeholder="Password"/></label><button type="submit">Secure sign in <span>→</span></button></form><Link className="auth-back" href="/login">← Customer sign in</Link></section></main>;
}
