import AdminMobileNav from "@/components/admin/AdminMobileNav";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {saveCommissionSettingAction,markCommissionPaidAction} from "@/app/admin/actions";
export const dynamic="force-dynamic";
const money=(n:number)=>"₹"+Number(n||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
export default async function CommissionAdminPage({searchParams}:{searchParams:Promise<{updated?:string;error?:string}>}){
 const p=await searchParams;const s=await createClient();if(!s)redirect("/admin/login");
 const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/admin/login");
 const {data:r}=await s.from("user_roles").select("role").eq("user_id",String(c.claims.sub)).maybeSingle();
 if(!r||r.role!=="super_admin")redirect("/admin/login?error=unauthorized");
 const [{data:settings},{data:owners},{data:ledger},{count:dueCount},{count:paidCount},{count:unconfiguredCount}]=await Promise.all([
  s.from("marketplace_commission_settings").select("id,booking_type,owner_business_id,commission_type,commission_value,is_active,effective_from,owner_businesses(business_name)").order("booking_type"),
  s.from("owner_businesses").select("id,business_name").order("business_name"),
  s.from("marketplace_commission_ledger").select("id,booking_type,booking_reference,owner_business_id,commission_type,commission_value,commission_base,commission_amount,status,payment_reference,paid_at,created_at,owner_businesses(business_name)").order("created_at",{ascending:false}).limit(100),
  s.from("marketplace_commission_ledger").select("id",{count:"exact",head:true}).eq("status","due"),
  s.from("marketplace_commission_ledger").select("id",{count:"exact",head:true}).eq("status","paid"),
  s.from("marketplace_commission_ledger").select("id",{count:"exact",head:true}).eq("status","unconfigured")
 ]);
 const configForm=(type:"property"|"vehicle")=><form action={saveCommissionSettingAction} className="auth-form admin-record">
  <input type="hidden" name="booking_type" value={type}/>
  <b>{type==="property"?"Property bookings":"Vehicle bookings"}</b>
  <label>Scope<select name="owner_business_id" defaultValue=""><option value="">Global default — all owners</option>{(owners??[]).map((o:any)=><option key={o.id} value={o.id}>{o.business_name}</option>)}</select></label>
  <div className="admin-two-col"><label>Commission type<select name="commission_type" defaultValue="percentage"><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₹)</option></select></label><label>Commission value<input name="commission_value" type="number" min="0" max="10000000" step="0.01" required defaultValue="0"/></label></div>
  <label className="admin-check"><input type="checkbox" name="is_active" defaultChecked/><span>Active from save time</span></label>
  <button type="submit">Save {type} commission rule</button>
 </form>;
 return <main className="admin-shell"><aside className="admin-sidebar"><Link href="/admin" className="admin-logo">ANAIRA <b>HOMES</b><small>CONTROL CENTRE</small></Link><Link href="/admin">← Dashboard</Link><Link href="/admin/enquiries">Property enquiries</Link><Link href="/admin/properties">Property moderation</Link><Link href="/admin/vehicles">Vehicle management</Link><Link href="/admin/owners">Owner verification</Link><Link href="/admin/settings">Website & marketplace settings</Link><Link className="admin-nav-active" href="/admin/commissions">Commission ledger</Link><Link href="/admin/audit">Audit log</Link></aside>
 <section className="admin-main"><header className="admin-top"><div><small>SUPER ADMIN / FINANCE CONTROL</small><h1>Commission ledger</h1></div><Link href="/admin">← Dashboard</Link></header>
 {p.updated&&<div className="auth-success">{p.updated==="paid"?"Commission marked as paid.":"Commission rule saved."}</div>}
 {p.error&&<div className="auth-alert">Could not save this change. Please verify the values and current ledger status.</div>}
 <div className="admin-welcome"><span className="auth-kicker">DIRECT OWNER COLLECTION</span><h2>Track ANAIRA HOMES commission separately.</h2><p>Customers continue paying owners directly. The ledger records commission due to ANAIRA HOMES; it does not collect customer payments or trigger an online gateway.</p></div>
 <div className="admin-stat-grid">{[["Commission due",dueCount??0],["Marked paid",paidCount??0],["Bookings without a configured rule",unconfiguredCount??0]].map(([label,value])=><article className="admin-stat" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
 <div className="admin-panel"><span className="auth-kicker">01 / COMMISSION RULES</span><h2>Global defaults and owner overrides</h2><p>Owner-specific rules take priority over global defaults. The active rule and value are snapshotted when an owner confirms a booking. Percentage is limited to 0–100%; fixed commission is per confirmed booking.</p>
 <div className="admin-two-col">{configForm("property")}{configForm("vehicle")}</div>
 <h3>Saved rules</h3><div className="admin-record-list">{(settings??[]).map((x:any)=><article className="admin-record" key={x.id}><b>{x.booking_type==="property"?"Property":"Vehicle"} · {x.owner_business_id?x.owner_businesses?.business_name??"Owner override":"Global default"}</b><small>{x.commission_type==="percentage"?x.commission_value+"%":money(x.commission_value)+" per booking"} · {x.is_active?"Active":"Inactive"} · Effective {new Date(x.effective_from).toLocaleString("en-IN")}</small></article>)}</div></div>
 <div className="admin-panel"><span className="auth-kicker">02 / BOOKING COMMISSION</span><h2>Recent ledger entries</h2><p>Commission is generated automatically once a property or vehicle booking is confirmed. Security deposits are excluded from the commission base. Vehicle delivery fee and tax are excluded.</p>
 {!ledger?.length?<p>No confirmed bookings have generated ledger entries yet.</p>:<div className="admin-record-list">{ledger.map((x:any)=><article className="admin-record" key={x.id}><div className="admin-record-head"><div><b>{x.booking_reference??x.booking_type.toUpperCase()+" booking"}</b><small>{x.booking_type==="property"?"Property":"Vehicle"} · {x.owner_businesses?.business_name??"Owner record unavailable"} · {new Date(x.created_at).toLocaleString("en-IN")}</small><small>Base {money(x.commission_base)} · Rule {x.commission_type==="percentage"?x.commission_value+"%":x.commission_type==="fixed"?money(x.commission_value):"Not configured"} · Commission {money(x.commission_amount)}</small>{x.payment_reference&&<small>Payment reference: {x.payment_reference}</small>}</div><span className="admin-status">{x.status}</span></div>{x.status==="due"&&<form action={markCommissionPaidAction} className="admin-inline-form"><input type="hidden" name="ledger_id" value={x.id}/><label>Payment reference<input name="payment_reference" placeholder="UTR / receipt / cash reference"/></label><label>Notes<input name="notes" placeholder="Optional reconciliation note"/></label><button type="submit">Mark commission paid</button></form>}</article>)}</div>}</div>
 </section><AdminMobileNav/></main>;
}
