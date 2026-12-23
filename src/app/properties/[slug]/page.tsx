import Link from "next/link";
import PublicHeader from "@/components/navigation/public-header";
import {getPublicSiteSettings} from "@/lib/public-site-settings";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createPropertyEnquiryAction, requestPropertyUnitBookingAction } from "@/app/auth/actions";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> };
type PropertyDetail = {
  id: string; title: string; slug: string; description: string | null; property_type: string;
  address_text: string | null; rent_amount: number | string; rent_period: string;
  security_deposit: number | string; bedrooms: number | null; bathrooms: number | null;
  furnishing_status: string | null; amenities: string[] | null; available_from: string | null;
  room_configuration: string | null; bathroom_type: string | null; kitchen_type: string | null;
  contact_name: string | null; contact_phone: string | null; contact_whatsapp: string | null;
  area_sqft: number | string | null; floor_number: number | null; total_floors: number | null;
  suitable_for: string[] | null; food_included: boolean | null;
  locations: { name: string } | null; property_categories: { name: string } | null;
  property_media: { storage_path: string; alt_text: string | null; is_cover: boolean; sort_order: number }[] | null;
};
const humanize=(value:string)=>value.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase());
const money=(value:number|string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value));
export default async function PropertyDetailPage({ params, searchParams }: Props) {
  const { slug }=await params; const query=await searchParams; const supabase=await createClient(); if(!supabase) notFound();
  const {data:propertyData}=await supabase.from("properties")
    .select("id,title,slug,description,property_type,address_text,rent_amount,rent_period,security_deposit,bedrooms,bathrooms,furnishing_status,amenities,available_from,room_configuration,bathroom_type,kitchen_type,contact_name,contact_phone,contact_whatsapp,area_sqft,floor_number,total_floors,suitable_for,food_included,locations(name),property_categories(name),property_media(storage_path,alt_text,is_cover,sort_order)")
    .eq("slug",slug).eq("listing_status","published").eq("verification_status","verified").eq("availability_status","available").maybeSingle();
  const property=propertyData as unknown as PropertyDetail|null; if(!property) notFound();
  const {data:unitRows}=await supabase.from("property_units").select("id,unit_code,unit_name,unit_type,capacity,rent_amount,rent_period,security_deposit,availability_status").eq("property_id",property.id).eq("is_active",true).eq("availability_status","available").order("unit_code");
  const units=(unitRows??[]) as {id:string;unit_code:string;unit_name:string;unit_type:string;capacity:number;rent_amount:number|string|null;rent_period:string;security_deposit:number|string;availability_status:string}[];
  const media=[...(property.property_media??[])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order);
  const base=process.env.NEXT_PUBLIC_SUPABASE_URL??"";
  const photos=media.map(item=>({ ...item, url:base+"/storage/v1/object/public/property-media/"+item.storage_path.split("/").map(encodeURIComponent).join("/") }));
  const {data:authData}=await supabase.auth.getClaims(); const signedIn=Boolean(authData?.claims);
  const location=property.locations?.name??"Kullu–Manali";
  const contact=property.contact_whatsapp||property.contact_phone||"";
  let phone=contact.replace(/\D/g,""); if(phone.length===10) phone="91"+phone; if(phone.startsWith("0")&&phone.length===11) phone=phone.slice(1);
  const siteBase=process.env.NEXT_PUBLIC_SITE_URL||"https://anaira-homes-manali.vercel.app";
  const propertyUrl=(siteBase.endsWith("/")?siteBase.slice(0,-1):siteBase)+"/properties/"+property.slug;
  const message=[
    "Hello! I am interested in this property listed on ANAIRA HOMES.",
    "",
    "Property: "+property.title,
    "Location: "+location,
    "Rent: "+money(property.rent_amount)+" / "+property.rent_period,
    "Property link: "+propertyUrl,
    "",
    "Please share current availability, more photos, exact location and other details. I would also like to arrange a visit.",
    "",
    "Thank you!"
  ].join("\n");
  const whatsappUrl=phone?"https://wa.me/"+phone+"?text="+encodeURIComponent(message):"";
  const mapsQuery=[property.address_text,location].filter(Boolean).join(", ");
  const site=await getPublicSiteSettings();
  return <main className="lux-property-page">
    <PublicHeader subtitle="PROPERTY COLLECTION" navigation={site.navigation} contactPhone1={site.contact_phone_1} contactPhone2={site.contact_phone_2} locationLabel={site.location_label}/>
    <div className="lux-property-wrap">
      <nav className="lux-breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/search">Properties</Link><span>/</span><span>{property.title}</span></nav>
      <section className="lux-property-heading">
        <div><div className="lux-eyebrow"><span/> CURATED LIVING · KULLU–MANALI</div><div className="lux-title-row"><h1>{property.title}</h1><span className="lux-verified"><i/> Verified listing</span></div><p>{location}{property.address_text?" · "+property.address_text:""} <span>·</span> {property.property_categories?.name??humanize(property.property_type)}</p></div>
        <div className="lux-heading-price"><small>STARTING RENT</small><strong>{money(property.rent_amount)}</strong><span>per {property.rent_period}</span></div>
      </section>
      <section className={"lux-gallery "+(photos.length===1?"lux-gallery-single":"")} aria-label="Property photographs">
        {photos.length>0? <><a className="lux-gallery-main" href={photos[0].url} target="_blank" rel="noreferrer" style={{backgroundImage:"url("+JSON.stringify(photos[0].url)+")"}} aria-label="Open main property photo"><span>VIEW PHOTO ↗</span></a><div className="lux-gallery-side">{photos.slice(1,5).map((photo,i)=><a key={photo.storage_path} href={photo.url} target="_blank" rel="noreferrer" className="lux-gallery-thumb" style={{backgroundImage:"url("+JSON.stringify(photo.url)+")"}} aria-label={"Open property photo "+(i+2)}>{i===3&&photos.length>5?<b>+{photos.length-5} PHOTOS</b>:null}</a>)}</div></>:<div className="lux-no-photos"><span>ANAIRA HOMES</span><b>Photos coming soon</b><small>Contact us to request current property photographs.</small></div>}
      </section>
      <div className="lux-property-layout">
        <article className="lux-property-content">
          <div className="lux-section-kicker">THE SPACE</div><h2>A place to feel <em>at home.</em></h2>
          <p className="lux-description">{property.description||"For complete details, current availability and a personal viewing, contact the property representative."}</p>
          <section className="lux-spec-grid">
            {property.room_configuration&&<div><small>ROOM TYPE</small><b>{humanize(property.room_configuration)}</b></div>}
            {property.bedrooms!==null&&<div><small>BEDROOMS / BEDS</small><b>{property.bedrooms}</b></div>}
            {property.bathrooms!==null&&<div><small>BATHROOMS</small><b>{property.bathrooms}</b></div>}
            {property.bathroom_type&&<div><small>BATHROOM STYLE</small><b>{humanize(property.bathroom_type)}</b></div>}
            {property.kitchen_type&&<div><small>KITCHEN</small><b>{property.kitchen_type==="not_available"?"Not available":humanize(property.kitchen_type)}</b></div>}
            {property.furnishing_status&&<div><small>FURNISHING</small><b>{humanize(property.furnishing_status)}</b></div>}
            {property.area_sqft&&<div><small>AREA</small><b>{Number(property.area_sqft).toLocaleString("en-IN")} sq. ft.</b></div>}
            {property.floor_number!==null&&property.floor_number!==undefined&&<div><small>FLOOR</small><b>{property.floor_number}{property.total_floors!==null? " of "+property.total_floors:""}</b></div>}
            {property.food_included&&<div><small>MEALS</small><b>Food included</b></div>}
          </section>
          {Array.isArray(property.amenities)&&property.amenities.length>0&&<section className="lux-detail-section"><div className="lux-section-kicker">COMFORT & CONVENIENCE</div><h2>What this place <em>offers.</em></h2><div className="lux-amenities">{property.amenities.map(a=><span key={a}><i>✓</i>{humanize(a)}</span>)}</div></section>}
          {Array.isArray(property.suitable_for)&&property.suitable_for.length>0&&<section className="lux-detail-section"><div className="lux-section-kicker">GOOD TO KNOW</div><h2>Suitable <em>for.</em></h2><div className="lux-amenities">{property.suitable_for.map(a=><span key={a}><i>✓</i>{humanize(a)}</span>)}</div></section>}
          <section className="lux-location-card"><div><div className="lux-section-kicker">THE NEIGHBOURHOOD</div><h2>Find your place in <em>{location}.</em></h2><p>{property.address_text||location+", Himachal Pradesh"}</p><a href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(mapsQuery)} target="_blank" rel="noreferrer">OPEN LOCATION IN MAPS ↗</a></div><div className="lux-location-mark">⌖</div></section>
          {(property.contact_name||property.contact_phone)&&<p className="lux-contact-note">Listing contact: <b>{property.contact_name||"Property representative"}</b>{property.contact_phone?" · "+property.contact_phone:""}</p>}
        </article>
        <aside className="lux-booking-card" id="property-enquiry">
          <div className="lux-section-kicker">PROPERTY ENQUIRY</div><div className="lux-rent-line"><strong>{money(property.rent_amount)}</strong><span>/ {property.rent_period}</span></div>
          <div className="lux-price-divider"/><div className="lux-price-row"><span>Security deposit</span><b>{money(property.security_deposit)}</b></div><div className="lux-price-row"><span>Available from</span><b>{property.available_from||"Please enquire"}</b></div>
          {query.error==="enquiry"&&<p className="auth-alert">Please enter a valid phone number and message (at least 10 characters), then try again.</p>}{query.error==="booking"&&<p className="auth-alert">Those dates are invalid or the unit is no longer available. Please choose other dates.</p>}
          {whatsappUrl?<a className="lux-whatsapp-button" href={whatsappUrl} target="_blank" rel="noreferrer"><span>◉</span><span>ENQUIRE ON WHATSAPP<small>Opens with your message ready</small></span><b>↗</b></a>:<div className="lux-no-contact">WhatsApp contact is not available for this listing. Please use the enquiry form.</div>}
          {units.length>0&&<div className="lux-price-divider"/ >}{units.length>0&&<section className="lux-unit-availability"><div className="lux-section-kicker">AVAILABLE UNITS</div><h3>Choose your space</h3><div className="lux-unit-list">{units.map(unit=><div key={unit.id}><b>{unit.unit_name}</b><span>{unit.unit_code} · {humanize(unit.unit_type)} · Capacity {unit.capacity}</span><strong>{money(unit.rent_amount??property.rent_amount)} / {unit.rent_amount===null?property.rent_period:unit.rent_period}</strong></div>)}</div></section>}
          {!signedIn&&units.length>0&&<Link className="lux-login-enquiry" href={"/login?next="+encodeURIComponent("/properties/"+property.slug)}>Sign in to request a booking ↗</Link>}{signedIn&&units.length>0&&<form action={requestPropertyUnitBookingAction} className="property-enquiry-form lux-enquiry-form"><input type="hidden" name="slug" value={property.slug}/><div className="lux-section-kicker">REQUEST A BOOKING</div><label>Select unit<select name="unit_id" required defaultValue=""><option value="" disabled>Select available unit</option>{units.map(unit=><option key={unit.id} value={unit.id}>{unit.unit_code} · {unit.unit_name}</option>)}</select></label><div className="form-two"><label>Check-in<input type="date" name="check_in" min={new Date().toISOString().slice(0,10)} required/></label><label>Check-out<input type="date" name="check_out" min={new Date().toISOString().slice(0,10)} required/></label></div><label>Guests<input type="number" name="guest_count" min="1" max="100" defaultValue="1" required/></label><label>Message to owner (optional)<textarea name="customer_note" rows={2} maxLength={1000}/></label><button type="submit">REQUEST BOOKING ↗</button><p className="lux-safety-note">This is a booking request. The owner must confirm availability. No payment is collected here.</p></form>}
          {signedIn?<form action={createPropertyEnquiryAction} className="property-enquiry-form lux-enquiry-form"><input type="hidden" name="property_id" value={property.id}/><input type="hidden" name="slug" value={property.slug}/>{units.length>0&&<label>Select room / flat / bed<select name="unit_id" defaultValue="" required><option value="" disabled>Choose an available unit</option>{units.map(unit=><option key={unit.id} value={unit.id}>{unit.unit_code} · {unit.unit_name} · {money(unit.rent_amount??property.rent_amount)}/{unit.rent_amount===null?property.rent_period:unit.rent_period}</option>)}</select></label>}
          <label>Your phone number<input name="customer_phone" type="tel" required minLength={7} maxLength={20} placeholder="+91 98765 43210"/></label><label>Preferred visit date (optional)<input name="preferred_visit_date" type="date" min={new Date().toISOString().slice(0,10)}/></label><label>Your message<textarea name="message" rows={4} minLength={10} required defaultValue={"I am interested in "+property.title+". Please share more details and arrange a visit if possible."}/></label><button type="submit">SUBMIT ENQUIRY ↗</button></form>:<Link className="lux-login-enquiry" href={"/login?next="+encodeURIComponent("/properties/"+property.slug)}>Sign in to submit a tracked enquiry ↗</Link>}
          <p className="lux-safety-note">Please visit and verify the property before making any payment. Never transfer a deposit without confirming the owner and terms.</p>
        </aside>
      </div>
    </div>
    <div className="lux-mobile-actions">{whatsappUrl?<a href={whatsappUrl} target="_blank" rel="noreferrer" className="lux-mobile-wa">WhatsApp enquiry ↗</a>:<a href="#property-enquiry" className="lux-mobile-wa">Enquire now ↗</a>}<a href={property.contact_phone?"tel:"+property.contact_phone:whatsappUrl||"#"}>Call / Contact</a></div>
    <footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Built for better living.</span></footer>
  </main>;
}
