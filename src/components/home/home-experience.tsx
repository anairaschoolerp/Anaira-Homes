import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import styles from "./home-experience.module.css";

const categories = [
  { id: "01", title: "Rooms & private stays", copy: "A comfortable room for work, study or a fresh start.", symbol: "⌂", type: "room" },
  { id: "02", title: "Flats & apartments", copy: "Independent spaces for couples, families and professionals.", symbol: "▦", type: "flat" },
  { id: "03", title: "Houses & cottages", copy: "More privacy, more breathing room, your own pace.", symbol: "⌂", type: "house" },
  { id: "04", title: "PG accommodation", copy: "Practical stays with flexible shared facilities.", symbol: "◇", type: "pg" },
  { id: "05", title: "Shared accommodation", copy: "Find a shared space that fits your budget and lifestyle.", symbol: "⇄", type: "sharing" },
];

const places = [
  { name: "Manali", note: "Mountain town living", number: "01" },
  { name: "Kullu", note: "Valley neighbourhoods", number: "02" },
  { name: "Bhuntar", note: "Connected and convenient", number: "03" },
  { name: "Naggar", note: "Quiet hillside living", number: "04" },
  { name: "Kasol", note: "Riverside surroundings", number: "05" },
];

type Property = {
  id: string; title: string; slug: string; property_type: string;
  rent_amount: number | string; rent_period: string; bedrooms: number | null;
  bathrooms: number | null; is_featured?: boolean; room_configuration?: string | null; bathroom_type?: string | null; kitchen_type?: string | null;
  locations: { name: string; slug: string } | null;
  property_categories: { name: string } | null;
  property_media: { storage_path: string; is_cover: boolean; sort_order: number }[];
};

function money(value: number | string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));
}

async function getProperties(featuredOnly = false): Promise<Property[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  let query = supabase
    .from("properties")
    .select("id,title,slug,property_type,rent_amount,rent_period,bedrooms,bathrooms,is_featured,room_configuration,bathroom_type,kitchen_type,locations(name,slug),property_categories(name),property_media(storage_path,is_cover,sort_order)")
    .eq("listing_status", "published")
    .eq("verification_status", "verified")
    .eq("availability_status", "available");
  if (featuredOnly) query = query.eq("is_featured", true);
  const { data, error } = await query.order("published_at", { ascending: false }).limit(6);
  if (error || !data) return [];
  return data as unknown as Property[];
}

function PropertyCard({ property }: { property: Property }) {
  const media = [...(property.property_media ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)[0];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const imageUrl = media && supabaseUrl
    ? `${supabaseUrl}/storage/v1/object/public/property-media/${media.storage_path.split("/").map(encodeURIComponent).join("/")}`
    : null;
  return (
    <Link className={styles.listingCard} href={`/properties/${property.slug}`}>
      <div className={styles.listingImage} style={imageUrl ? { backgroundImage: `linear-gradient(180deg,transparent 55%,#102b2390),url("${imageUrl}")` } : undefined}>
        {!imageUrl && <span className={styles.imagePlaceholder}>ANAIRA HOMES</span>}
        <span className={styles.listingType}>{property.property_categories?.name ?? property.property_type}</span>
        {property.is_featured && <span className={styles.featuredBadge}>Featured</span>}
      </div>
      <div className={styles.listingInfo}>
        <span className={styles.listingLocation}>{property.locations?.name ?? "Kullu–Manali"}</span>
        <h3>{property.title}</h3>
        <div className={styles.listingMeta}>{property.room_configuration ? <span>{property.room_configuration.replaceAll("_"," ").toUpperCase()}</span> : property.bedrooms !== null ? <span>{property.bedrooms} bed</span> : null}{property.bathroom_type ? <span>{property.bathroom_type==="attached"?"Attached bath":property.bathroom_type==="none"?"No bathroom":property.bathroom_type+" bath"}</span> : property.bathrooms !== null ? <span>{property.bathrooms} bath</span> : null}{property.kitchen_type ? <span>{property.kitchen_type==="not_available"?"No kitchen":property.kitchen_type+" kitchen"}</span> : null}</div>
        <div className={styles.listingPrice}>{money(property.rent_amount)} <small>/ {property.rent_period}</small><b>↗</b></div>
      </div>
    </Link>
  );
}

export default async function HomeExperience() {
  const [featured, recent] = await Promise.all([getProperties(true), getProperties(false)]);
  const authClient = await createClient();
  const { data: authData } = authClient ? await authClient.auth.getClaims() : { data: null };
  const signedIn = Boolean(authData?.claims);
  const featuredIds = new Set(featured.map((property) => property.id));
  const newProperties = recent.filter((property) => !featuredIds.has(property.id)).slice(0, 3);
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="ANAIRA HOMES home">
          <span className={styles.brandMark}>A</span>
          <span className={styles.brandWords}>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/search">Find a home</Link><a href="#discover">Categories</a><a href="#places">Locations</a><a href="#owners">For owners</a>
          {signedIn ? <Link className={styles.navSignUp} href="/account">My account</Link> : <><Link className={styles.navSignIn} href="/login">Sign in</Link><Link className={styles.navSignUp} href="/signup">Sign up</Link></>}
        </nav>
        <Link className={styles.headerCta} href={signedIn ? "/owner" : "/signup?mode=owner"}>List your property <span>↗</span></Link>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroBackdrop} aria-hidden="true"><span/><span/><span/></div>
        <div className={styles.heroText}>
          <div className={styles.kicker}><i/> A MORE CONSIDERED WAY TO FIND HOME</div>
          <h1>Find a place<br/>that feels like <em>yours.</em></h1>
          <p className={styles.lead}>Discover rooms, apartments, homes and shared spaces across Kullu–Manali. Compare the details, then connect directly.</p>
          <form className={styles.search} action="/search" method="get">
            <label><span>LOCATION</span><input name="location" defaultValue="" aria-label="Location" placeholder="Manali, Kullu, Bhuntar..."/></label>
            <label><span>PROPERTY TYPE</span><select name="type" defaultValue="any" aria-label="Property type"><option value="any">All property types</option><option value="room">Rooms</option><option value="flat">Flats & apartments</option><option value="house">Houses & cottages</option><option value="pg">PG accommodation</option><option value="sharing">Shared accommodation</option></select></label>
            <button type="submit">Explore homes <b>→</b></button>
          </form>
          <div className={styles.heroFoot}><span className={styles.liveDot}/> Starting in Kullu–Manali, Himachal Pradesh <span className={styles.footDivider}>/</span> Made for India</div>
        </div>

        <div className={styles.scene} aria-label="Illustration of a Himalayan home">
          <div className={styles.sceneHalo}/>
          <div className={styles.sceneTag}><span>THE HIMALAYAN COLLECTION</span><b>Find your own corner of the valley.</b></div>
          <div className={`${styles.orbit} ${styles.orbitOne}`}/><div className={`${styles.orbit} ${styles.orbitTwo}`}/>
          <div className={styles.moon}/>
          <div className={`${styles.peak} ${styles.peakFar}`}/><div className={`${styles.peak} ${styles.peakMid}`}/><div className={`${styles.peak} ${styles.peakNear}`}/>
          <div className={`${styles.pine} ${styles.pineA}`}/><div className={`${styles.pine} ${styles.pineB}`}/><div className={`${styles.pine} ${styles.pineC}`}/>
          <div className={styles.houseShadow}/>
          <div className={styles.house}><div className={styles.houseRoof}><span/></div><div className={styles.houseUpper}><i/><i/><i/></div><div className={styles.houseLower}><i/><i/><b/></div><div className={styles.houseDeck}/></div>
          <div className={styles.sceneGround}/>
          <div className={styles.scenePill}><span>⌂</span><div><b>Your next chapter starts here</b><small>Explore available homes</small></div><i>↗</i></div>
          <div className={styles.sceneCoordinates}>32°14&apos;N&nbsp;&nbsp; 77°11&apos;E <span>HIMACHAL · INDIA</span></div>
        </div>
        <div className={styles.heroIndex}>01 <span>/</span> 05</div>
      </section>

      <section className={styles.rentalChooser} aria-label="Choose a rental service"><div className={styles.rentalChooserHead}><div><div className={styles.eyebrow}>ONE MARKETPLACE · TWO WAYS TO RENT <i/></div><h2>Find a place. <em>Rent a ride.</em></h2></div><p>Discover a place to stay or a two-wheeler to explore the valley. One ANAIRA HOMES account for your rentals.</p></div><div className={styles.rentalChooserGrid}><Link className={styles.rentalChooserCard} href="/search"><span>01 / STAY RENTALS</span><i>⌂</i><div><h3>Find a stay</h3><p>Rooms, flats, houses, PG accommodation and shared spaces.</p></div><b>Explore homes ↗</b></Link><Link className={styles.rentalChooserCard} href="/vehicles"><span>02 / BIKE & SCOOTER RENTALS</span><i>↗</i><div><h3>Rent a bike or scooty</h3><p>Discover scooters, motorcycles and electric two-wheelers.</p></div><b>Explore rides ↗</b></Link></div></section>

      <div className={styles.promise}>
        <div><b>Clear property details</b><span>Know the rent and essentials upfront</span></div>
        <div><b>Direct connections</b><span>Enquire with owners and dealers</span></div>
        <div><b>Local discovery</b><span>Explore homes neighbourhood by neighbourhood</span></div>
      </div>

      <section className={styles.discover} id="discover">
        <div className={styles.sectionTop}><div><div className={styles.eyebrow}>FIND YOUR KIND OF SPACE <i/></div><h2>A home for every<br/><em>kind of living.</em></h2></div><p>Start with what you need. Browse by property type and discover spaces for different budgets, routines and life stages.</p></div>
        <div className={styles.categoryGrid}>{categories.map((item) => <Link className={styles.category} href={`/search?type=${item.type}`} key={item.id}><div className={styles.categoryTop}><span>{item.id} / 05</span><i>{item.symbol}</i></div><h3>{item.title}</h3><p>{item.copy}</p><span className={styles.categoryLink}>Explore spaces <b>↗</b></span></Link>)}</div>
      </section>

      <section className={styles.featured} id="featured">
        <div className={styles.sectionTop}><div><div className={styles.eyebrow}>SELECTED FOR YOU <i/></div><h2>Featured <em>homes.</em></h2></div><p>Admin-selected properties that are verified and currently available.</p></div>
        {featured.length ? <div className={styles.listingGrid}>{featured.map((property) => <PropertyCard key={property.id} property={property}/>)}</div> : <div className={styles.noListings}><span>⌂</span><div><b>Featured homes are coming soon.</b><p>As verified owners publish properties, selected homes will appear here. We never fill this space with sample listings.</p></div><Link href="/search">Browse all homes ↗</Link></div>}
        <div className={styles.sectionAction}><Link href="/search">Explore all available properties <span>↗</span></Link></div>
      </section>

      <section className={styles.recent} id="recent">
        <div className={styles.sectionTop}><div><div className={styles.eyebrow}>FRESH FROM THE VALLEY <i/></div><h2>Recently <em>listed.</em></h2></div><p>The latest verified properties added by local owners and dealers.</p></div>
        {newProperties.length ? <div className={styles.listingGrid}>{newProperties.map((property) => <PropertyCard key={property.id} property={property}/>)}</div> : <div className={styles.recentEmpty}>New verified listings will appear here as soon as they become available.</div>}
      </section>

      <section className={styles.quickSearch}>
        <div><div className={styles.eyebrow}>START WITH A PLACE <i/></div><h2>Popular ways to <em>search.</em></h2></div>
        <div className={styles.quickLinks}>
          <Link href="/search?location=Manali">Rooms in Manali <span>↗</span></Link>
          <Link href="/search?type=flat&location=Kullu">Flats in Kullu <span>↗</span></Link>
          <Link href="/search?type=pg&location=Bhuntar">PG in Bhuntar <span>↗</span></Link>
          <Link href="/search?type=house&location=Naggar">Houses in Naggar <span>↗</span></Link>
          <Link href="/search?type=sharing&location=Kasol">Shared stays in Kasol <span>↗</span></Link>
        </div>
      </section>

      <section className={styles.locations} id="places">
        <div className={styles.locationIntro}><div className={styles.kicker}><i/> ROOTED IN HIMACHAL</div><h2>Find your corner<br/>of the <em>valley.</em></h2><p>Our first neighbourhoods are in Kullu–Manali. We are building a better way to discover homes, one local community at a time.</p><Link href="/search">Explore all locations <span>↗</span></Link></div>
        <div className={styles.placeList}>{places.map((place) => <Link href={`/search?location=${encodeURIComponent(place.name)}`} key={place.name}><span>{place.number}</span><div><b>{place.name}</b><small>{place.note}</small></div><i>↗</i></Link>)}</div>
        <div className={styles.locationContour} aria-hidden="true"/>
      </section>

      <section className={styles.whySection}>
        <div className={styles.eyebrow}>A BETTER WAY TO FIND HOME <i/></div>
        <h2>More clarity. Better connections.<br/><em>A place that feels right.</em></h2>
        <div className={styles.whyGrid}>
          <article><span>01</span><h3>Browse with confidence</h3><p>See verified, published and available property listings with clear details.</p></article>
          <article><span>02</span><h3>Know before you enquire</h3><p>Review rent, property type, amenities and essential information first.</p></article>
          <article><span>03</span><h3>Connect directly</h3><p>Send an enquiry and coordinate with the owner or dealer for a visit.</p></article>
        </div>
      </section>

      <section className={styles.ownerSection} id="owners">
        <div className={styles.ownerCard}><div className={styles.eyebrow}>FOR PROPERTY OWNERS & DEALERS <i/></div><h2>Have a property?<br/>Let it find its <em>people.</em></h2><p>Publish your property, manage enquiries and keep availability updated from one simple owner workspace.</p><Link href={signedIn ? "/owner" : "/signup?mode=owner"}>List your property <span>↗</span></Link></div>
        <div className={styles.ownerAside}><span>A / H</span><p>Good homes deserve to be discovered by the right people.</p><small>ANAIRA HOMES · BUILT FOR BETTER LIVING</small></div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerBrand}><Link className={styles.brand} href="/"><span className={styles.brandMark}>A</span><span className={styles.brandWords}>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></Link><p>Discover a place to call home, starting in Kullu–Manali.</p></div>
        <div className={styles.footerLinks}><b>Explore</b><Link href="/search">Find a home</Link><a href="#discover">Property types</a><a href="#places">Locations</a></div>
        <div className={styles.footerLinks}><b>For owners</b><Link href={signedIn ? "/owner" : "/signup?mode=owner"}>List a property</Link><Link href="/login">Owner sign in</Link><Link href="/account">My account</Link></div>
        <div className={styles.footerBottom}><span>© {new Date().getFullYear()} Anaira Graphics & Digital Solution</span><Link href="/admin/login">Admin portal ↗</Link><span>Built for better living.</span></div>
      </footer>
      <nav className={styles.mobileNav} aria-label="Mobile navigation">
        <Link href="/" aria-current="page"><span>⌂</span>Home</Link><Link href="/search"><span>⌕</span>Search</Link><Link href="/account"><span>▤</span>Enquiries</Link><Link href={signedIn ? "/account" : "/login"}><span>◯</span>Account</Link>
      </nav>
    </main>
  );
}
