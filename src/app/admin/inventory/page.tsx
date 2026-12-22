import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminMobileNav from "@/components/admin/AdminMobileNav";
import {reviewPropertyUnitBookingAdminAction} from "@/app/admin/actions";
export const dynamic = "force-dynamic";

export default async function AdminInventory() {
  const s = await createClient();
  if (!s) redirect("/admin/login");
  const { data: c } = await s.auth.getClaims();
  if (!c?.claims) redirect("/admin/login");
  const { data: role } = await s.from("user_roles").select("role").eq("user_id", String(c.claims.sub)).maybeSingle();
  if (!role || !["admin","super_admin"].includes(role.role)) redirect("/admin/login?error=unauthorized");

  const [{ data: properties }, { data: units }, { data: rentals }, { data: bookings }] = await Promise.all([
    s.from("properties").select("id,title,slug,availability_status,listing_status,verification_status,owner_businesses(business_name)").order("created_at", { ascending: false }).limit(250),
    s.from("property_units").select("id,property_id,unit_code,unit_name,unit_type,capacity,availability_status,is_active").order("created_at", { ascending: false }).limit(500),
    s.from("property_rental_periods").select("id,property_id,unit_id,tenant_name,tenant_phone,start_date,expected_end_date,actual_end_date,status").order("start_date", { ascending: false }).limit(500),
    s.from("property_unit_bookings").select("id,property_id,unit_id,check_in,check_out,guest_count,total_amount,status,payment_status,created_at,properties(title),property_units(unit_code,unit_name)").order("created_at", { ascending: false }).limit(500)
  ]);
  const propertyRows = properties ?? [];
  const unitRows = units ?? [];
  const rentalRows = rentals ?? [];
  const bookingRows = bookings ?? [];
  const pendingBookings = bookingRows.filter((b) => b.status === "pending");
  const propertyMap = new Map(propertyRows.map((p) => [p.id, p]));
  const active = rentalRows.filter((r) => r.status === "active");
  const stats = [
    ["Properties", propertyRows.length],
    ["Units / beds", unitRows.length],
    ["Active rentals", active.length],
    ["Available units", unitRows.filter((u) => u.availability_status === "available" && u.is_active).length],
    ["Maintenance", unitRows.filter((u) => u.availability_status === "maintenance").length],
    ["Pending date bookings", pendingBookings.length]
  ];

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-logo">ANAIRA <b>HOMES</b><small>CONTROL CENTRE</small></Link>
        <Link href="/admin">← Dashboard</Link>
        <Link href="/admin/properties">Property moderation</Link>
        <Link className="admin-nav-active" href="/admin/inventory">Rental inventory</Link>
        <Link href="/admin/owners">Owner verification</Link>
        <Link href="/admin/settings">Website settings</Link>
      </aside>
      <section className="admin-main">
        <header className="admin-top">
          <div><small>MARKETPLACE / OPERATIONS</small><h1>Hybrid rental inventory</h1></div>
          <Link href="/admin">← Dashboard</Link>
        </header>
        <div className="admin-stat-grid">
          {stats.map(([label, value]) => <article className="admin-stat" key={label}><span>{label}</span><strong>{value}</strong></article>)}
        </div>
        <div className="admin-panel"><h2>Manage property units</h2><p>Select a parent property to configure its rooms, flats and beds.</p>{propertyRows.length===0?<p>No properties have been added yet.</p>:<div className="admin-record-list">{propertyRows.map((property)=><article className="admin-record" key={property.id}><div className="admin-record-head"><div><b>{property.title}</b><small>{property.listing_status} · {property.verification_status} · {property.availability_status}</small></div><Link href={"/owner/properties/"+property.id+"/units"}>Manage units / beds ↗</Link></div></article>)}</div>}</div>
        <div className="admin-panel">
          <h2>Unit inventory</h2>
          <p>Property records remain the parent listings. Each room, flat, PG room or bed is independently tracked.</p>
          {unitRows.length === 0 ? <p>No separate units have been created yet. Existing property-level listings are preserved.</p> : (
            <div className="admin-record-list">
              {unitRows.map((unit) => {
                const property = propertyMap.get(unit.property_id);
                const rental = active.find((item) => item.unit_id === unit.id);
                return (
                  <article className="admin-record" key={unit.id}>
                    <div className="admin-record-head">
                      <div>
                        <b>{unit.unit_code} · {unit.unit_name}</b>
                        <small>{property?.title ?? "Property"} · {unit.unit_type.replaceAll("_", " ")} · Capacity {unit.capacity}</small>
                        {rental ? <small>Tenant: {rental.tenant_name} · {rental.tenant_phone ?? "No phone"} · Since {rental.start_date}</small> : null}
                      </div>
                      <span className="admin-status">{unit.availability_status}</span>
                    </div>
                    <Link href={"/owner/properties/"+unit.property_id+"/units"}>Manage unit inventory ↗</Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        <div className="admin-panel">
          <h2>Date-based unit booking requests</h2>
          {bookingRows.length === 0 ? <p>No date-based unit bookings yet.</p> : <div className="admin-record-list">{bookingRows.slice(0,100).map((booking) => <article className="admin-record" key={booking.id}><div className="admin-record-head"><div><b>{booking.properties?.[0]?.title ?? "Property"} · {booking.property_units?.[0]?.unit_code ?? "Unit"} / {booking.property_units?.[0]?.unit_name ?? ""}</b><small>{booking.check_in} → {booking.check_out} · {booking.guest_count} guest(s) · ₹{Number(booking.total_amount).toLocaleString("en-IN")}</small></div><span className="admin-status">{booking.status}</span></div>{booking.status==="pending"&&<form action={reviewPropertyUnitBookingAdminAction} className="admin-inline-form"><input type="hidden" name="booking_id" value={booking.id}/><label>Decision<select name="decision"><option value="confirm">Confirm</option><option value="reject">Reject</option></select></label><label>Note<input name="owner_note" maxLength={1000}/></label><button type="submit">Save decision</button></form>}</article>)}</div>}
        </div>
        <div className="admin-panel">
          <h2>Recent rental history</h2>
          {rentalRows.length === 0 ? <p>No rental records yet.</p> : (
            <div className="admin-record-list">
              {rentalRows.slice(0, 100).map((rental) => {
                const property = propertyMap.get(rental.property_id);
                const unit = unitRows.find((item) => item.id === rental.unit_id);
                return (
                  <article className="admin-record" key={rental.id}>
                    <div className="admin-record-head">
                      <div>
                        <b>{rental.tenant_name} · {property?.title ?? "Property"}</b>
                        <small>{unit?.unit_code ?? "Whole property"} · {rental.start_date} → {rental.actual_end_date ?? rental.expected_end_date ?? "Ongoing"}</small>
                      </div>
                      <span className="admin-status">{rental.status}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <AdminMobileNav />
    </main>
  );
}
