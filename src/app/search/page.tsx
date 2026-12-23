import Link from "next/link";
import PublicHeader from "@/components/navigation/public-header";
import {getPublicSiteSettings} from "@/lib/public-site-settings";
import { createClient } from "@/lib/supabase/server";

type SearchParams = Promise<{ location?: string; type?: string; checkin?: string; checkout?: string; guests?: string }>;
type Property = {
  id: string; title: string; slug: string; description: string | null;
  property_type: string; rent_amount: number | string; rent_period: string;
  bedrooms: number | null; bathrooms: number | null;
  locations: { name: string; slug: string } | null;
  property_categories: { name: string } | null;
  property_media: { storage_path: string; is_cover: boolean; sort_order: number }[];
};

function money(value: number | string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const location = params.location?.trim() || "";
  const requestedType = params.type || "any";
  const type = ["room", "flat"].includes(requestedType) ? requestedType : "any";
  const checkin = /^\d{4}-\d{2}-\d{2}$/.test(params.checkin ?? "") ? params.checkin! : "";
  const checkout = /^\d{4}-\d{2}-\d{2}$/.test(params.checkout ?? "") ? params.checkout! : "";
  const guests = ["1","2","3","4","5"].includes(params.guests ?? "") ? params.guests! : "";
  const supabase = await createClient();
  const dateRequested = Boolean(checkin || checkout);
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  let availabilityIds: string[] | null = null;
  let dateError: string | null = null;
  if (dateRequested) {
    if (!checkin || !checkout || checkout <= checkin || checkin < today) {
      dateError = "Choose a valid future check-in and a later check-out date.";
    } else if (supabase) {
      const { data: availableRows, error: availabilityError } = await supabase.rpc(
        "search_available_property_ids",
        { p_check_in: checkin, p_check_out: checkout, p_guest_count: Number(guests || "1") }
      );
      if (availabilityError) dateError = "Date availability could not be checked. Please try again.";
      else availabilityIds = (availableRows ?? []).map((row: { property_id: string }) => row.property_id);
    }
  }
  let properties: Property[] = [];
  let error: { message: string } | null = dateError ? { message: dateError } : !supabase ? { message: "Database connection is unavailable." } : null;
  if (supabase && !dateError && !(dateRequested && availabilityIds?.length === 0)) {
    let query = supabase.from("properties")
      .select("id,title,slug,description,property_type,rent_amount,rent_period,bedrooms,bathrooms,locations!inner(name,slug),property_categories(name),property_media(storage_path,is_cover,sort_order)")
      .eq("listing_status", "published")
      .eq("verification_status", "verified")
      .eq("availability_status", "available")
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(60);
    if (type !== "any") query = query.eq("property_type", type);
    if (location) query = query.ilike("locations.name", `%${location.replace(/[%_]/g, "")}%`);
    if (availabilityIds) query = query.in("id", availabilityIds);
    const result = await query;
    error = result.error ? { message: result.error.message } : null;
    properties = (result.error ? [] : (result.data ?? [])) as unknown as Property[];
  }

  const site=await getPublicSiteSettings();
  return (
    <main className="search-page explore-page">
      <PublicHeader subtitle="PROPERTY DISCOVERY" navigation={site.navigation} contactPhone1={site.contact_phone_1} contactPhone2={site.contact_phone_2} locationLabel={site.location_label}/>
      <section className="search-results-intro"><div className="eyebrow dark"><span/> PROPERTY DISCOVERY</div><h1>Find your next<br/><em>place to call home.</em></h1><p>{location ? <>Showing available homes around <b>{location}</b>.</> : "Explore verified rooms and flats in Kullu–Manali."}</p>
        {(checkin || checkout || guests) && <p className="search-preference-note">Your request: {checkin || "Flexible move-in"}{checkout ? " – " + checkout : ""}{guests ? " · " + (guests === "5" ? "5+ guests" : guests + (guests === "1" ? " guest" : " guests")) : ""}. Results with both dates are checked against available units and overlapping booking requests.</p>}
        <form className="results-filter" action="/search" method="get"><input type="hidden" name="checkin" value={checkin}/><input type="hidden" name="checkout" value={checkout}/><input type="hidden" name="guests" value={guests}/><input name="location" aria-label="Location" defaultValue={location} placeholder="City or locality"/><select name="type" aria-label="Property type" defaultValue={type}><option value="any">Any property</option><option value="room">Room</option><option value="flat">Flat / Apartment</option></select><button type="submit">Update search →</button></form>
      </section>
      <section className="live-search-results">
        <div className="search-count">{properties.length} verified {properties.length === 1 ? "property" : "properties"} available</div>
        {properties.length ? <div className="live-property-grid">{properties.map((property) => {
          const media = [...(property.property_media ?? [])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order)[0];
          const url = media && process.env.NEXT_PUBLIC_SUPABASE_URL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/property-media/${media.storage_path.split("/").map(encodeURIComponent).join("/")}` : null;
          return <Link className="live-property-card" href={`/properties/${property.slug}`} key={property.id}>
            <div className="live-property-image" style={url ? {backgroundImage:`linear-gradient(180deg,transparent 55%,#102b2390),url("${url}")`} : undefined}>{!url && <span>ANAIRA HOMES</span>}<i>{property.property_categories?.name ?? property.property_type}</i></div>
            <div className="live-property-body"><small>{property.locations?.name ?? "Kullu–Manali"}</small><h2>{property.title}</h2><p>{[property.bedrooms !== null ? `${property.bedrooms} bed` : null, property.bathrooms !== null ? `${property.bathrooms} bath` : null].filter(Boolean).join(" · ")}</p><strong>{money(property.rent_amount)} <em>/ {property.rent_period}</em></strong></div>
          </Link>;
        })}</div> : <div className="empty-results"><div className="empty-icon">⌂</div><h2>{error ? "Property search is temporarily unavailable." : "No verified homes found yet."}</h2><p>{error ? "Please try again in a little while." : "Try another location or property type, or choose different dates. New verified properties will appear here as owners publish their listings."}</p><Link href="/">Return to homepage <span>↗</span></Link></div>}
      </section>
      <footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Kullu–Manali launch area</span></footer>
    </main>
  );
}
