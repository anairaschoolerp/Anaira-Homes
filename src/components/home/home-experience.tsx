import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import styles from "./home-experience.module.css";

type Property = {
  id:string; title:string; slug:string; property_type:string; rent_amount:number|string; rent_period:string;
  bedrooms:number|null; bathrooms:number|null; is_featured?:boolean; room_configuration?:string|null;
  locations:{name:string;slug:string}|null; property_categories:{name:string}|null;
  property_media:{storage_path:string;is_cover:boolean;sort_order:number}[];
};
const money=(value:number|string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value));
async function getProperties(featuredOnly=false):Promise<Property[]>{
  const supabase=await createClient(); if(!supabase)return [];
  let query=supabase.from("properties").select("id,title,slug,property_type,rent_amount,rent_period,bedrooms,bathrooms,is_featured,room_configuration,locations(name,slug),property_categories(name),property_media(storage_path,is_cover,sort_order)").eq("listing_status","published").eq("verification_status","verified").eq("availability_status","available");
  if(featuredOnly)query=query.eq("is_featured",true);
  const {data,error}=await query.order("published_at",{ascending:false}).limit(10);
  return error||!data?[]:data as unknown as Property[];
}
function photoFor(property:Property){
  const media=[...(property.property_media??[])].sort((a,b)=>Number(b.is_cover)-Number(a.is_cover)||a.sort_order-b.sort_order)[0];
  const root=process.env.NEXT_PUBLIC_SUPABASE_URL;
  return media&&root?root+"/storage/v1/object/public/property-media/"+media.storage_path.split("/").map(encodeURIComponent).join("/"):null;
}
function PropertyCard({property,index}:{property:Property;index:number}){
  const image=photoFor(property);
  return <Link href={"/properties/"+property.slug} className={styles.card}>
    <div className={styles.cardImage} style={image?{backgroundImage:"linear-gradient(180deg,transparent 45%,#0c2119a8),url("+JSON.stringify(image)+")"}:undefined}>
      {!image&&<span className={styles.noPhoto}>ANAIRA HOMES</span>}
      <span className={styles.cardType}>{property.property_categories?.name??property.property_type}</span>
      {property.is_featured&&<span className={styles.cardFeatured}>FEATURED</span>}
      <b className={styles.cardIndex}>0{index+1}</b>
    </div>
    <div className={styles.cardBody}><small>{property.locations?.name??"Kullu–Manali"}</small><h3>{property.title}</h3>
      <div className={styles.cardMeta}>{property.room_configuration?.replaceAll("_"," ")??(property.bedrooms!==null?property.bedrooms+" bed":null)}{property.bathrooms!==null?" · "+property.bathrooms+" bath":""}</div>
      <div className={styles.cardPrice}><b>{money(property.rent_amount)}</b><span>/ {property.rent_period}</span><i>↗</i></div>
    </div>
  </Link>;
}
export default async function HomeExperience(){
  const [featured,recent]=await Promise.all([getProperties(true),getProperties(false)]);
  const auth=await createClient();const {data}=auth?await auth.auth.getClaims():{data:null};const signedIn=Boolean(data?.claims);
  const picks=featured.length?featured:recent.slice(0,6);
  const hero=picks[0];const heroImage=hero?photoFor(hero):null;
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.brand} href="/" aria-label="ANAIRA HOMES home"><span className={styles.brandMark}>A</span><span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></Link>
      <nav className={styles.nav}><Link href="/search">Explore</Link><Link href="/vehicles">Vehicle Rental</Link>{signedIn?<Link href="/account">My account</Link>:<Link href="/login">Sign in</Link>}</nav>
      <Link className={styles.headerCta} href={signedIn?"/owner":"/signup?mode=owner"}>List your property ↗</Link>
    </header>
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <div className={styles.kicker}><i/> THE KULLU–MANALI COLLECTION</div>
        <h1>Find a place<br/>to call <em>your own.</em></h1>
        <p>Thoughtfully listed rooms, homes and stays across the valley.</p>
        <form className={styles.search} action="/search" method="get">
          <label><small>WHERE</small><input name="location" placeholder="Manali, Kullu, Bhuntar..."/></label>
          <label><small>PROPERTY</small><select name="type" defaultValue="any"><option value="any">Any property</option><option value="room">Rooms</option><option value="flat">Flats</option><option value="house">Houses</option><option value="pg">PG</option><option value="sharing">Shared stays</option></select></label>
          <button type="submit">Explore homes <b>↗</b></button>
        </form>
        <div className={styles.heroFoot}><span/> VERIFIED LISTINGS <i/> LOCAL DISCOVERY <i/> MADE FOR INDIA</div>
      </div>
      <div className={styles.heroVisual}>
        {heroImage?<div className={styles.heroPhoto} style={{backgroundImage:"linear-gradient(180deg,#10271a00 45%,#10271a99),url("+JSON.stringify(heroImage)+")"}}/>:<div className={styles.heroPhotoFallback}><span>ANAIRA HOMES</span><b>Your next chapter<br/>starts in the valley.</b></div>}
        <div className={styles.heroPhotoFrame}/>
        <div className={styles.heroCaption}><small>FEATURED HOME · KULLU–MANALI</small><b>{hero?.title??"Find your place in the valley"}</b>{hero&&<span>{hero.locations?.name??"Himachal Pradesh"} · {money(hero.rent_amount)} / {hero.rent_period}</span>}</div>
        <div className={styles.heroSeal}>A<span>H</span></div>
      </div>
    </section>
    <section className={styles.featured} id="featured">
      <div className={styles.sectionHead}><div><small>THE ANAIRA EDIT</small><h2>Homes worth <em>discovering.</em></h2></div><Link href="/search">View all homes ↗</Link></div>
      {picks.length?<div className={styles.slider}>{picks.map((p,i)=><PropertyCard key={p.id} property={p} index={i}/>)}</div>:<div className={styles.empty}><span>⌂</span><div><b>New homes are on their way.</b><p>Verified properties will appear here as they become available.</p></div><Link href="/search">Explore listings ↗</Link></div>}
      <div className={styles.sliderHint}><span>SWIPE TO EXPLORE</span><i/> <b>01 — {String(Math.max(picks.length,1)).padStart(2,"0")}</b></div>
    </section>
    <section className={styles.vehicleSection} aria-label="Vehicle rentals"><div className={styles.vehicleArt}><span className={styles.vehicleOrb}>ANAIRA<br/><b>RIDE</b></span><span className={styles.vehicleGlyph}>⌁</span><small>EXPLORE MORE · TRAVEL FREELY</small></div><div className={styles.vehicleCopy}><div className={styles.vehicleKicker}><i/> A SEPARATE ANAIRA EXPERIENCE</div><h2>Find your ride.<br/><em>Own the journey.</em></h2><p>Rent bikes and scooters for your Kullu–Manali trip. Explore available rides, check rental details and send a booking request.</p><Link href="/vehicles">EXPLORE VEHICLE RENTALS <b>↗</b></Link><small className={styles.vehicleNote}>BIKES · SCOOTERS · LOCAL RIDES</small></div></section>
    <section className={styles.locations}><div><small>EXPLORE THE VALLEY</small><h2>Find your<br/><em>neighbourhood.</em></h2></div><div className={styles.placeLinks}>{["Manali","Kullu","Bhuntar","Naggar","Kasol"].map((name,i)=><Link href={"/search?location="+name} key={name}><span>0{i+1}</span>{name}<b>↗</b></Link>)}</div></section>
    <section className={styles.owner}><div><small>FOR OWNERS & DEALERS</small><h2>Have a home to <em>share?</em></h2><p>List your property, manage enquiries and connect with people looking for a place to stay.</p></div><Link href={signedIn?"/owner":"/signup?mode=owner"}>List your property <b>↗</b></Link></section>
    <footer className={styles.footer}><Link className={styles.brand} href="/"><span className={styles.brandMark}>A</span><span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></Link><span>© {new Date().getFullYear()} ANAIRA HOMES · KULLU–MANALI</span><Link href="/admin/login">Admin ↗</Link></footer>
    <nav className={styles.mobileNav}><Link href="/">⌂<small>Home</small></Link><Link href="/search">⌕<small>Explore</small></Link><Link href="/vehicles">⌁<small>Vehicle</small></Link><Link href="/account">◯<small>Account</small></Link></nav>
  </main>;
}
