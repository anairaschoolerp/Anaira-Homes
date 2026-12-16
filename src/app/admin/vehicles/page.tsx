import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export default async function VehicleAdminPage(){
 const s=await createClient();if(!s)redirect("/admin/login");
 const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/admin/login");
 const {data:r}=await s.from("user_roles").select("role").eq("user_id",String(c.claims.sub)).maybeSingle();
 if(!r||!["admin","super_admin"].includes(r.role))redirect("/admin/login?error=unauthorized");
 const [all,pending,published,docs]=await Promise.all([
  s.from("vehicles").select("id",{count:"exact",head:true}),
  s.from("vehicles").select("id",{count:"exact",head:true}).eq("listing_status","pending_review"),
  s.from("vehicles").select("id",{count:"exact",head:true}).eq("listing_status","published").eq("verification_status","verified"),
  s.from("vehicle_documents").select("id",{count:"exact",head:true}).eq("verification_status","pending")
 ]);
 const {data:vehicles}=await s.from("vehicles").select("id,title,brand,model,listing_status,verification_status,availability_status,created_at,locations(name),vehicle_categories(name),owner_businesses(business_name)").order("created_at",{ascending:false}).limit(50);
 const stats=[["Total vehicles",all.count],["Awaiting review",pending.count],["Verified & published",published.count],["Documents pending",docs.count]];
 return <main className="admin-shell"><aside className="admin-sidebar"><Link href="/admin" className="admin-logo">ANAIRA <b>HOMES</b><small>CONTROL CENTRE</small></Link><Link href="/admin">← Dashboard</Link><Link href="/admin/properties">Property moderation</Link><Link className="admin-nav-active" href="/admin/vehicles">Vehicle management</Link><Link href="/admin/owners">Owner verification</Link><Link href="/admin/settings">Locations & categories</Link></aside><section className="admin-main"><header className="admin-top"><div><small>MARKETPLACE / VEHICLE RENTALS</small><h1>Vehicle management</h1></div><Link href="/admin">← Dashboard</Link></header><div className="admin-welcome"><span className="auth-kicker">BIKE & SCOOTER RENTALS</span><h2>Manage the ride marketplace.</h2><p>Review vehicle listings, partner documents and publishing status. Vehicle booking and payments will be enabled in a later certified phase.</p></div><div className="admin-stat-grid">{stats.map(([label,value])=><article className="admin-stat" key={label}><span>{label}</span><strong>{value??"—"}</strong></article>)}</div><div className="admin-panel"><h2>Vehicle inventory</h2><p>Only verified, published and available vehicles appear in customer discovery.</p>{vehicles?.length?<div className="admin-compact-list">{vehicles.map(v=><span key={v.id}><b>{v.title}</b> · {v.brand} {v.model} · {(v.locations as {name:string}[]|null)?.[0]?.name??"—"} <small>{v.listing_status} / {v.verification_status}</small></span>)}</div>:<div className="recentEmpty">No vehicle listings have been submitted yet. Vehicle partner listing form is the next implementation phase.</div>}</div></section></main>;
}
