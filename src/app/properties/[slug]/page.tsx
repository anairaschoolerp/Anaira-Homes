import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createPropertyEnquiryAction } from "@/app/auth/actions";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> };

type PropertyDetail = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  property_type: string;
  address_text: string | null;
  rent_amount: number | string;
  rent_period: string;
  security_deposit: number | string;
  bedrooms: number | null;
  bathrooms: number | null;
  furnishing_status: string | null;
  amenities: string[] | null;
  available_from: string | null;
  room_configuration: string | null;
  bathroom_type: string | null;
  kitchen_type: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_whatsapp: string | null;
  locations: { name: string } | null;
  property_categories: { name: string } | null;
  property_media: {
    storage_path: string;
    alt_text: string | null;
    is_cover: boolean;
    sort_order: number;
  }[] | null;
};
export default async function PropertyDetailPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const supabase = await createClient();
  if (!supabase) notFound();
  const { data: propertyData } = await supabase.from("properties")
    .select("id,title,slug,description,property_type,address_text,rent_amount,rent_period,security_deposit,bedrooms,bathrooms,furnishing_status,amenities,available_from,room_configuration,bathroom_type,kitchen_type,contact_name,contact_phone,contact_whatsapp,locations(name),property_categories(name),property_media(storage_path,alt_text,is_cover,sort_order)")
    .eq("slug", slug)
    .eq("listing_status", "published")
    .eq("verification_status", "verified")
    .eq("availability_status", "available")
    .maybeSingle();
  const property = propertyData as unknown as PropertyDetail | null;
  if (!property) notFound();
  const media = [...(property.property_media ?? [])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const { data: authData } = await supabase.auth.getClaims();
  const signedIn = Boolean(authData?.claims);
  const money = (value: number | string) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value));
  return <main className="property-detail-page">
    <header className="site-header"><Link className="brand" href="/"><span className="brand-mark">A</span><span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></Link><Link className="owner-link" href="/search">← Browse homes</Link></header>
    <div className="detail-wrap">
      <div className="detail-crumb"><Link href="/">Home</Link> / <Link href="/search">Properties</Link> / {property.title}</div>
      <div className="detail-gallery">{media.length ? media.map((item)=><div key={item.storage_path} className="detail-photo" role="img" aria-label={item.alt_text || property.title} style={{backgroundImage:`url("${base}/storage/v1/object/public/property-media/${item.storage_path.split("/").map(encodeURIComponent).join("/")}")`}}/>) : <div className="detail-photo detail-placeholder">ANAIRA HOMES</div>}</div>
      <div className="detail-columns"><article><small className="detail-location">{property.locations?.name ?? "Kullu–Manali"} · {property.property_categories?.name ?? property.property_type}</small><h1>{property.title}</h1><p className="detail-description">{property.description || "Contact the property owner for more information about this home."}</p>
        <div className="detail-facts">{property.bedrooms !== null && <span><b>{property.bedrooms}</b> Bedrooms</span>}{property.bathrooms !== null && <span><b>{property.bathrooms}</b> Bathrooms</span>}{property.furnishing_status && <span><b>{property.furnishing_status.replace("_"," ")}</b> Furnishing</span>}{property.room_configuration && <span><b>{property.room_configuration.replaceAll("_"," ").toUpperCase()}</b> Room type</span>}{property.bathroom_type && <span><b>{property.bathroom_type==="none"?"No bathroom":property.bathroom_type.replace("_"," ")}</b> Bathroom</span>}{property.kitchen_type && <span><b>{property.kitchen_type==="not_available"?"No kitchen":property.kitchen_type.replace("_"," ")}</b> Kitchen</span>}</div>
        {Array.isArray(property.amenities) && property.amenities.length > 0 && <section className="detail-amenities"><h2>What this place offers</h2><ul>{property.amenities.map((amenity) => <li key={amenity}>{amenity.replace(/_/g, " ")}</li>)}</ul></section>}
        {property.address_text && <p className="detail-address">{property.address_text}</p>}{(property.contact_name||property.contact_phone||property.contact_whatsapp)&&<section className="detail-contact"><h2>Listing contact</h2>{property.contact_name&&<p>{property.contact_name}</p>}{property.contact_phone&&<p><a href={`tel:${property.contact_phone}`}>{property.contact_phone}</a></p>}{property.contact_whatsapp&&<p><a href={`https://wa.me/${property.contact_whatsapp.replace(/[^0-9]/g,"")}`} target="_blank" rel="noreferrer">Contact on WhatsApp ↗</a></p>}</section>}
      </article><aside className="detail-price"><small>{property.rent_period.toUpperCase()} RENT</small><strong>{money(property.rent_amount)} <em>/ {property.rent_period}</em></strong><p>Security deposit: {money(property.security_deposit)}</p><p>Availability: {property.available_from || "Contact owner"}</p>{query.error === "enquiry" && <p className="auth-alert">Please enter a valid phone number and message (at least 10 characters), then try again.</p>}{signedIn ? <form action={createPropertyEnquiryAction} className="property-enquiry-form"><input type="hidden" name="property_id" value={property.id}/><input type="hidden" name="slug" value={property.slug}/><label>Your phone number<input name="customer_phone" type="tel" required minLength={7} maxLength={20} placeholder="+91 98765 43210"/></label><label>Preferred visit date (optional)<input name="preferred_visit_date" type="date" min={new Date().toISOString().slice(0,10)}/></label><label>Your message<textarea name="message" rows={4} minLength={10} required defaultValue={`I am interested in ${property.title}. Please share more details and arrange a visit if possible.`}/></label><button type="submit">Send property enquiry ↗</button></form> : <Link className="detail-enquire-link" href={`/login?next=${encodeURIComponent(`/properties/${property.slug}`)}`}>Sign in to enquire ↗</Link>}<small>Never pay a deposit before verifying the property and owner.</small></aside></div>
    </div>
    <footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Built for better living.</span></footer>
  </main>;
}
