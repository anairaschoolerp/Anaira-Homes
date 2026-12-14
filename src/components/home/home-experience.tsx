"use client";

import styles from "./home-experience.module.css";

const categories = [
  { id: "01", title: "Rooms & private stays", copy: "A comfortable room for work, study or a fresh start.", symbol: "⌂", type: "room" },
  { id: "02", title: "Flats & apartments", copy: "Independent spaces for couples, families and professionals.", symbol: "▦", type: "flat" },
  { id: "03", title: "Houses & cottages", copy: "More privacy, more breathing room, your own pace.", symbol: "⌂", type: "house" },
  { id: "04", title: "PG & shared living", copy: "Flexible stays and practical shared spaces.", symbol: "◇", type: "pg" },
];

const places = [
  { name: "Manali", note: "Mountain town living", number: "01" },
  { name: "Kullu", note: "Valley neighbourhoods", number: "02" },
  { name: "Bhuntar", note: "Connected and convenient", number: "03" },
  { name: "Naggar", note: "Quiet hillside living", number: "04" },
  { name: "Kasol", note: "Riverside surroundings", number: "05" },
];

export default function HomeExperience() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="ANAIRA HOMES home">
          <span className={styles.brandMark}>A</span>
          <span className={styles.brandWords}>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span>
        </a>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#discover">Discover</a><a href="#places">Locations</a><a href="#owners">For owners</a>
        </nav>
        <a className={styles.headerCta} href="#owners">List your property <span>↗</span></a>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroBackdrop} aria-hidden="true"><span/><span/><span/></div>
        <div className={styles.heroText}>
          <div className={styles.kicker}><i/> A MORE CONSIDERED WAY TO FIND HOME</div>
          <h1>Find your place<br/>in the <em>mountains.</em></h1>
          <p className={styles.lead}>Rooms, apartments, homes and shared spaces — discover a place that fits the way you want to live.</p>
          <form className={styles.search} action="/search" method="get">
            <label><span>WHERE</span><input name="location" defaultValue="Kullu–Manali" aria-label="Location" placeholder="Choose a location"/></label>
            <label><span>PROPERTY TYPE</span><select name="type" defaultValue="any" aria-label="Property type"><option value="any">All property types</option><option value="room">Rooms</option><option value="flat">Flats & apartments</option><option value="house">Houses & cottages</option><option value="pg">PG & shared living</option></select></label>
            <button type="submit">Explore homes <b>→</b></button>
          </form>
          <div className={styles.heroFoot}><span className={styles.liveDot}/> Launching in Kullu–Manali, Himachal Pradesh <span className={styles.footDivider}>/</span> Made for India</div>
        </div>

        <div className={styles.scene} aria-label="Layered three-dimensional illustration of a Himalayan home">
          <div className={styles.sceneHalo}/>
          <div className={styles.sceneTag}><span>THE HIMALAYAN COLLECTION</span><b>Live closer to what matters.</b></div>
          <div className={styles.orbit orbitOne}/><div className={styles.orbit orbitTwo}/>
          <div className={styles.moon}/>
          <div className={styles.peak peakFar}/><div className={styles.peak peakMid}/><div className={styles.peak peakNear}/>
          <div className={styles.pine pineA}/><div className={styles.pine pineB}/><div className={styles.pine pineC}/>
          <div className={styles.houseShadow}/>
          <div className={styles.house}>
            <div className={styles.houseRoof}><span/></div>
            <div className={styles.houseUpper}><i/><i/><i/></div>
            <div className={styles.houseLower}><i/><i/><b/></div>
            <div className={styles.houseDeck}/>
          </div>
          <div className={styles.sceneGround}/>
          <div className={styles.scenePill}><span>⌂</span><div><b>A place of your own</b><small>Explore homes in the valley</small></div><i>↗</i></div>
          <div className={styles.sceneCoordinates}>32°14'N&nbsp;&nbsp; 77°11'E <span>HIMACHAL · INDIA</span></div>
        </div>
        <div className={styles.heroIndex}>01 <span>/</span> 05</div>
      </section>

      <div className={styles.promise}>
        <div><b>Know the details</b><span>Clear information before you enquire</span></div>
        <div><b>Connect directly</b><span>Enquire with owners and dealers</span></div>
        <div><b>Discover locally</b><span>Built around real neighbourhoods</span></div>
      </div>

      <section className={styles.discover} id="discover">
        <div className={styles.sectionTop}><div><div className={styles.eyebrow}>FIND YOUR KIND OF SPACE <i/></div><h2>A home for every<br/><em>kind of living.</em></h2></div><p>Start with what you need. Explore different kinds of spaces and find the right fit for your next chapter.</p></div>
        <div className={styles.categoryGrid}>
          {categories.map((item) => <a className={styles.category} href={`/search?type=${item.type}`} key={item.id}>
            <div className={styles.categoryTop}><span>{item.id} / 04</span><i>{item.symbol}</i></div><h3>{item.title}</h3><p>{item.copy}</p><span className={styles.categoryLink}>Explore spaces <b>↗</b></span>
          </a>)}
        </div>
      </section>

      <section className={styles.locations} id="places">
        <div className={styles.locationIntro}><div className={styles.kicker}><i/> ROOTED IN HIMACHAL</div><h2>Find your corner<br/>of the <em>valley.</em></h2><p>Our first neighbourhoods are in Kullu–Manali. We are building a better way to discover homes, one local community at a time.</p><a href="/search">Explore all locations <span>↗</span></a></div>
        <div className={styles.placeList}>{places.map((place) => <a href={`/search?location=${encodeURIComponent(place.name)}`} key={place.name}><span>{place.number}</span><div><b>{place.name}</b><small>{place.note}</small></div><i>↗</i></a>)}</div>
        <div className={styles.locationContour} aria-hidden="true"/>
      </section>

      <section className={styles.ownerSection} id="owners">
        <div className={styles.ownerCard}><div className={styles.eyebrow}>FOR PROPERTY OWNERS & DEALERS <i/></div><h2>Put your property<br/>in the <em>right hands.</em></h2><p>Bring your property online, manage enquiries and keep your availability up to date — all in one place.</p><a href="mailto:homes@anaira.in?subject=ANAIRA%20HOMES%20Property%20Listing">List your property <span>↗</span></a></div>
        <div className={styles.ownerAside}><span>A / H</span><p>Better connections begin with a place to call home.</p><small>ANAIRA HOMES · BUILT FOR BETTER LIVING</small></div>
      </section>

      <footer className={styles.footer}><a className={styles.brand} href="/"><span className={styles.brandMark}>A</span><span className={styles.brandWords}>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></a><span>© {new Date().getFullYear()} Anaira Graphics & Digital Solution</span><span>Built for better living.</span></footer>
    </main>
  );
}
