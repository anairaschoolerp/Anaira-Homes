import Link from "next/link";
import PublicHeader from "@/components/navigation/public-header";
import {getPublicSiteSettings} from "@/lib/public-site-settings";
import { createClient } from "@/lib/supabase/server";

type SearchParams = Promise<{ location?: string; category?: string; error?: string }>;
type Vehicle = {
 id:string; title:string; slug:string; brand:string; model:string; fuel_type:string;
 rent_day:number|string; security_deposit:number|string; pickup_address:string;
 locations:{name:string}|null; vehicle_categories:{name:string}|null;
 vehicle_media:{storage_path:string;is_cover:boolean;sort_order:number}[];
};
function money(v:number|string){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(v));}

export default async function VehiclesPage({searchParams}:{searchParams:SearchParams}){
 const params=await searchParams; const location=params.location?.trim()??""; const category=params.category??"all"; const error=params.error;
 const supabase=await createClient();
 let query=supabase?.from("vehicle_public_listings").select("id,title,slug,brand,model,fuel_type,rent_day,security_deposit,pickup_address,locations!inner(name),vehicle_categories!inner(name,slug)").order("published_at",{ascending:false}).limit(60);
 if(query&&location) query=query.ilike("locations.name",`%${location.replace(/[%_]/g,"")}%`);
 if(query&&category!=="all") query=query.eq("vehicle_categories.slug",category);
 const {data,error:queryError}=query?await query:{data:[],error:null}; const vehicleRows=(queryError?[]:(data??[])) as unknown as Vehicle[];
 const ids=vehicleRows.map(v=>v.id);const {data:mediaRows}=supabase&&ids.length?await supabase.from("vehicle_media").select("vehicle_id,storage_path,is_cover,sort_order").in("vehicle_id",ids):{data:[]};
 const rows=vehicleRows.map(v=>({...v,vehicle_media:(mediaRows??[]).filter(m=>m.vehicle_id===v.id)}));
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const site=await getPublicSiteSettings();
 return <main className="search-page vehicles-page"><PublicHeader subtitle="FIND A PLACE · RENT A RIDE" navigation={site.navigation} contactPhone1={site.contact_phone_1} contactPhone2={site.contact_phone_2} locationLabel={site.location_label}/>
 <section className="search-results-intro"><div className="eyebrow dark"><span/> TWO-WHEELER RENTALS</div><h1>Explore more.<br/><em>Ride the valley.</em></h1><p>Find scooters, motorcycles and electric two-wheelers around Kullu–Manali.</p>
 <form className="results-filter" action="/vehicles" method="get"><input name="location" defaultValue={location} placeholder="City or pickup area" aria-label="Location"/><select name="category" defaultValue={category} aria-label="Vehicle category"><option value="all">All two-wheelers</option><option value="scooters">Scooters</option><option value="motorcycles">Motorcycles</option><option value="electric-scooters">Electric scooters</option><option value="electric-motorcycles">Electric motorcycles</option></select><button>Find a ride →</button></form></section>
 <section className="live-search-results">{error&&<div className="auth-alert">{error==="booking-unavailable"?"Those dates are no longer available. Please choose another period.":error==="booking-dates"?"Please enter a valid pickup and return time.":error==="booking-details"?"Please complete all booking details.":"Unable to submit the booking request."}</div>}<div className="search-count">{rows.length} verified vehicles available</div>
 {rows.length?<div className="live-property-grid">{rows.map(v=>{const media=[...(v.vehicle_media??[])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order)[0];const url=media&&base?`${base}/storage/v1/object/public/vehicle-media/${media.storage_path.split("/").map(encodeURIComponent).join("/")}`:null;return <Link className="live-property-card" href={`/vehicles/${v.slug}`} key={v.id}><div className="live-property-image" style={url?{backgroundImage:`linear-gradient(180deg,transparent 55%,#102b2390),url("${url}")`}:undefined}>{!url&&<span>ANAIRA RIDES</span>}<i>{v.vehicle_categories?.name??"Two-wheeler"}</i></div><div className="live-property-body"><small>{v.locations?.name??"Kullu–Manali"}</small><h2>{v.title}</h2><p>{v.brand} {v.model} · {v.fuel_type}</p><strong>{money(v.rent_day)} <em>/ day</em></strong></div></Link>})}</div>:<div className="empty-results"><div className="empty-icon">↗</div><h2>{queryError?"Vehicle search is temporarily unavailable.":"Verified rides are coming soon."}</h2><p>{queryError?"Please try again shortly.":"No vehicle partners have published verified vehicles yet. We do not display sample or imaginary listings."}</p><Link href="/">Back to ANAIRA HOMES ↗</Link></div>}</section><footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Stay rentals · Bike & scooter rentals</span></footer></main>;
}
