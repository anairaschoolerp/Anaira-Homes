import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/auth/actions";
export const dynamic = "force-dynamic";
export default async function AdminDashboard() {
 const supabase=await createClient();
 if(!supabase) redirect("/admin/login?error=config");
 const {data}=await supabase.auth.getClaims();
 if(!data?.claims) redirect("/admin/login");
 const userId=String(data.claims.sub);
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",userId).maybeSingle();
 if(!role || !["super_admin","admin"].includes(role.role)) { await supabase.auth.signOut(); redirect("/admin/login?error=unauthorized"); }
 const email=String(data.claims.email ?? "");
 const [users,owners,properties,pending]=await Promise.all([
  supabase.from("profiles").select("id",{count:"exact",head:true}),
  supabase.from("owner_businesses").select("id",{count:"exact",head:true}),
  supabase.from("properties").select("id",{count:"exact",head:true}),
  supabase.from("properties").select("id",{count:"exact",head:true}).eq("listing_status","pending_review")
 ]);
 const stats=[["Registered profiles",users.count],["Owner / dealer accounts",owners.count],["Property listings",properties.count],["Awaiting review",pending.count]];
 return <main className="admin-shell"><aside className="admin-sidebar"><Link href="/" className="admin-logo">ANAIRA <b>HOMES</b><small>CONTROL CENTRE</small></Link><span className="admin-nav-label">OVERVIEW</span><Link className="admin-nav-active" href="/admin">Dashboard</Link><Link href="/admin">Property moderation</Link><Link href="/admin">Owner verification</Link><Link href="/admin">Customers & users</Link><Link href="/admin">Locations & categories</Link><Link href="/admin">Plans & subscriptions</Link><Link href="/admin">Reports & settings</Link><div className="admin-sidebar-bottom">Secure administrator session</div></aside><section className="admin-main"><header className="admin-top"><div><small>ANAIRA HOMES / ADMINISTRATION</small><h1>Dashboard overview</h1></div><div className="admin-user"><span>{email}</span><form action={signOutAction}><button>Sign out</button></form></div></header><div className="admin-welcome"><span className="auth-kicker">SUPER ADMINISTRATOR</span><h2>Good to have you back.</h2><p>Manage the Kullu–Manali launch marketplace from one secure workspace.</p></div><div className="admin-stat-grid">{stats.map(([label,value])=><article className="admin-stat" key={label}><span>{label}</span><strong>{value ?? "—"}</strong></article>)}</div><div className="admin-panel"><div><span className="auth-kicker">OPERATIONS</span><h2>Marketplace control</h2><p>These modules are navigation placeholders until their workflows are implemented and tested.</p></div><div className="admin-module-grid"><article><b>Property moderation</b><span>Review, verify, publish or reject listings.</span></article><article><b>Owner verification</b><span>Verify owners and property dealers separately.</span></article><article><b>User management</b><span>Review customer and business accounts.</span></article><article><b>Marketplace configuration</b><span>Manage locations, categories and listing plans.</span></article></div></div></section></main>;
}
