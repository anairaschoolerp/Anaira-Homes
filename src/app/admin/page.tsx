import AdminMobileNav from "@/components/admin/AdminMobileNav";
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
 if(!role||!["admin","super_admin"].includes(role.role)) { await supabase.auth.signOut(); redirect("/admin/login?error=unauthorized"); }
 const email=String(data.claims.email ?? "");
 const [users,owners,properties,pending,unverifiedOwners,enquiries,newEnquiries]=await Promise.all([
  supabase.from("profiles").select("id",{count:"exact",head:true}),
  supabase.from("owner_businesses").select("id",{count:"exact",head:true}),
  supabase.from("properties").select("id",{count:"exact",head:true}),
  supabase.from("properties").select("id",{count:"exact",head:true}).eq("listing_status","pending_review"),
  supabase.from("owner_businesses").select("id",{count:"exact",head:true}).neq("verification_status","verified"),
  supabase.from("property_enquiries").select("id",{count:"exact",head:true}),
  supabase.from("property_enquiries").select("id",{count:"exact",head:true}).eq("status","NEW")
 ]);
 const stats=[["Registered profiles",users.count],["Owner / dealer accounts",owners.count],["Property listings",properties.count],["Awaiting review",pending.count],["Owners needing review",unverifiedOwners.count],["Property enquiries",enquiries.count],["New enquiries",newEnquiries.count]];
 return <main className="admin-shell"><aside className="admin-sidebar"><Link href="/" className="admin-logo">ANAIRA <b>HOMES</b><small>CONTROL CENTRE</small></Link><span className="admin-nav-label">OVERVIEW</span><Link className="admin-nav-active" href="/admin">Dashboard</Link><Link href="/admin/enquiries">Property enquiries</Link><Link href="/admin/properties">Property moderation</Link><Link href="/admin/inventory">Rental inventory</Link><Link href="/admin/vehicles">Vehicle management</Link><Link href="/admin/owners">Owner verification</Link>{role.role==="super_admin"&&<><Link href="/admin/users">Customers & users</Link><Link href="/admin/settings">Website & marketplace settings</Link><Link href="/admin/audit">Audit log</Link></>}<div className="admin-sidebar-bottom">Secure administrator session</div></aside><section className="admin-main"><header className="admin-top"><div><small>ANAIRA HOMES / ADMINISTRATION</small><h1>Dashboard overview</h1></div><div className="admin-user"><span>{email}</span><form action={signOutAction}><button>Sign out</button></form></div></header><div className="admin-welcome"><span className="auth-kicker">{role.role==="super_admin"?"SUPER ADMINISTRATOR":"ADMINISTRATOR"}</span><h2>Good to have you back.</h2><p>Manage the Kullu–Manali launch marketplace from one secure workspace.</p></div><div className="admin-stat-grid">{stats.map(([label,value])=><article className="admin-stat" key={label}><span>{label}</span><strong>{value ?? "—"}</strong></article>)}</div><div className="admin-panel"><div><span className="auth-kicker">OPERATIONS</span><h2>Marketplace control</h2><p>Review live marketplace activity and manage the launch configuration.</p></div><div className="admin-module-grid"><Link href="/admin/enquiries"><b>Property enquiries ↗</b><span>View customer leads, visit requests, follow-ups and conversion status.</span></Link><Link href="/admin/properties/new"><b>＋ Add property ↗</b><span>Create a residential or commercial property listing.</span></Link><Link href="/admin/properties"><b>Property moderation ↗</b><span>Review, verify, publish or reject listings.</span></Link><Link href="/admin/inventory"><b>Rental inventory ↗</b><span>Track units, beds, occupied rooms and rental history.</span></Link><Link href="/admin/vehicles/new"><b>＋ Add vehicle ↗</b><span>Create a bike, scooter or EV listing for a partner.</span></Link><Link href="/admin/vehicles"><b>Vehicle management ↗</b><span>Review, verify, publish or reject vehicle listings.</span></Link><Link href="/admin/owners"><b>Owner verification ↗</b><span>Verify owners and property dealers separately.</span></Link>{role.role==="super_admin"&&<><Link href="/admin/users"><b>User management ↗</b><span>Review registered accounts and assign approved roles.</span></Link><Link href="/admin/settings"><b>Marketplace configuration ↗</b><span>Manage locations and property categories.</span></Link><Link href="/admin/commissions"><b>Commission ledger ↗</b><span>Configure property and vehicle commission, track dues and record owner payments.</span></Link><Link href="/admin/audit"><b>Audit log ↗</b><span>Review sensitive administrative changes.</span></Link></>}</div></div></section><AdminMobileNav/></main>;
}
