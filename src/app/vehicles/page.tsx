import Link from "next/link";
import PublicHeader from "@/components/navigation/public-header";
import {getPublicSiteSettings} from "@/lib/public-site-settings";
import {createClient} from "@/lib/supabase/server";

type SearchParams=Promise<{location?:string;category?:string;sort?:string;max_price?:string;error?:string}>;
type Vehicle={id:string;title:string;slug:string;brand:string;model:string;fuel_type:string;rent_day:number|string;security_deposit:number|string;pickup_address:string;locations:{name:string}|null;vehicle_categories:{name:string;slug:string}|null;vehicle_media:{storage_path:string;is_cover:boolean;sort_order:number}[]};
const money=(value:number|string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value)||0);

export default async function VehiclesPage({searchParams}:{searchParams:SearchParams}){
 const p=await searchParams,location=p.location?.trim()??"",category=p.category??"all",sort=p.sort??"recommended",maxPrice=p.max_price??"",error=p.error;
 const supabase=await createClient();
 if(!supabase){const site=await getPublicSiteSettings();return <main className="search-page vehicles-page"><PublicHeader subtitle="FIND A PLACE · RENT A RIDE" navigation={site.navigation} contactPhone1={site.contact_phone_1} contactPhone2={site.contact_phone_2} locationLabel={site.location_label}/><div className="empty-results"><h2>Vehicle search is temporarily unavailable.</h2><p>Please try again shortly.</p></div></main>;}
 const [{data:categories},{data,error:queryError}]=await Promise.all([
  supabase.from("vehicle_categories").select("id,name,slug").eq("is_active",true).order("sort_order"),
  (async()=>{let q=supabase.from("vehicle_public_listings").select("id,title,slug,brand,model,fuel_type,rent_day,security_deposit,pickup_address,locations!inner(name),vehicle_categories!inner(name,slug)").limit(60);
   if(location)q=q.ilike("locations.name",`%${location.replace(/[%_]/g,"")}%`);
   if(category!=="all")q=q.eq("vehicle_categories.slug",category);
   const ceiling=Number(maxPrice);if(maxPrice&&Number.isFinite(ceiling)&&ceiling>=0)q=q.lte("rent_day",ceiling);
   if(sort==="price_low")q=q.order("rent_day",{ascending:true});else if(sort==="price_high")q=q.order("rent_day",{ascending:false});else q=q.order("published_at",{ascending:false});
   return await q;
  })()
 ]);
 const vehicleRows=(queryError?[]:(data??[])) as unknown as Vehicle[],ids=vehicleRows.map(v=>v.id);
 const {data:mediaRows}=ids.length?await supabase.from("vehicle_media").select("vehicle_id,storage_path,is_cover,sort_order").in("vehicle_id",ids):{data:[]};
 const rows=vehicleRows.map(v=>({...v,vehicle_media:(mediaRows??[]).filter(m=>m.vehicle_id===v.id)}));
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL,site=await getPublicSiteSettings();
 return <main className="search-page vehicles-page">
  <PublicHeader subtitle="FIND A PLACE · RENT A RIDE" navigation={site.navigation} contactPhone1={site.contact_phone_1} contactPhone2={site.contact_phone_2} locationLabel={site.location_label}/>
  <section className="search-results-intro"><div className="eyebrow dark"><span/> ANAIRA RIDES · VERIFIED PARTNERS</div><h1>Explore more.<br/><em>Ride the valley.</em></h1><p>Compare verified scooters, motorcycles and electric rides around Kullu–Manali. Choose your pickup area and rental budget.</p>
   <form className="results-filter" action="/vehicles" method="get">
    <input name="location" defaultValue={location} placeholder="City or pickup area" aria-label="Pickup location"/>
    <select name="category" defaultValue={category} aria-label="Vehicle category"><option value="all">All two-wheelers</option>{(categories??[]).map(c=><option key={c.id} value={c.slug}>{c.name}</option>)}</select>
    <input name="max_price" type="number" min="0" step="50" defaultValue={maxPrice} placeholder="Max ₹ / day" aria-label="Maximum daily price"/>
    <select name="sort" defaultValue={sort} aria-label="Sort vehicles"><option value="recommended">Recommended</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select>
    <button type="submit">Find a ride →</button>
   </form><div className="vehicle-filter-note"><span>✓ Verified listings only</span><span>✓ Clear daily rental rates</span><span>✓ Secure booking flow</span></div>
  </section>
  <section className="live-search-results">
   {error&&<div className="auth-alert">{error==="booking-unavailable"?"Those dates are no longer available or the vehicle is blocked. Please choose another period.":error==="booking-dates"?"Please choose a valid future pickup and return time.":error==="booking-details"?"Please complete all booking details.":"Unable to submit the booking request. Please try again."}</div>}
   <div className="search-count"><span>{rows.length} verified {rows.length===1?"vehicle":"vehicles"}</span><Link href="/vehicles">Clear filters ↗</Link></div>
   {rows.length?<div className="live-property-grid">{rows.map(v=>{const media=[...(v.vehicle_media??[])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order)[0];const url=media&&base?`${base}/storage/v1/object/public/vehicle-media/${media.storage_path.split("/").map(encodeURIComponent).join("/")}`:null;return <Link className="live-property-card vehicle-listing-card" href={`/vehicles/${v.slug}`} key={v.id}>
    <div className="live-property-image" style={url?{backgroundImage:`linear-gradient(180deg,transparent 48%,#102b23c9),url("${url}")`}:undefined}>{!url&&<span>ANAIRA RIDES</span>}<i>{v.vehicle_categories?.name??"Two-wheeler"}</i></div>
    <div className="live-property-body"><small>{v.locations?.name??"Kullu–Manali"} · {v.fuel_type}</small><h2>{v.title}</h2><p>{v.brand} {v.model}</p><strong>{money(v.rent_day)} <em>/ day</em></strong><p className="vehicle-card-deposit">Refundable deposit: {money(v.security_deposit)}</p><span className="vehicle-card-cta">View details & book →</span></div>
   </Link>})}</div>:<div className="empty-results"><div className="empty-icon">↗</div><h2>{queryError?"Vehicle search is temporarily unavailable.":"No verified rides match these filters."}</h2><p>{queryError?"Please try again shortly.":"Try another pickup area, remove the price limit or browse all available vehicles. We never show sample or imaginary listings."}</p><Link href="/vehicles">View all rides ↗</Link></div>}
  </section><footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Stay rentals · Bike & scooter rentals</span></footer>
 </main>;
}
