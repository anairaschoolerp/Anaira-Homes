const categories = [
  { number: "01", title: "Rooms & private stays", detail: "Comfortable spaces for students, professionals and travellers.", icon: "⌂" },
  { number: "02", title: "Flats & apartments", detail: "Independent living, from compact studios to family homes.", icon: "▦" },
  { number: "03", title: "Houses & cottages", detail: "More room, more privacy and a place to settle in.", icon: "⌂" },
  { number: "04", title: "PG & shared living", detail: "Practical options for flexible budgets and longer stays.", icon: "◇" },
];

const locations = ["Manali", "Kullu", "Bhuntar", "Naggar", "Kasol"];

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="/" aria-label="ANAIRA HOMES home">
          <span className="brand-mark">A</span>
          <span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#explore">Explore homes</a>
          <a href="#how-it-works">How it works</a>
          <a href="#owners">For property owners</a>
        </nav>
        <a className="owner-link" href="#owners">List your property <span>↗</span></a>
      </header>

      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <div className="eyebrow"><span /> A BETTER WAY TO FIND YOUR NEXT ADDRESS</div>
          <h1>Find a place<br />that feels like <em>home.</em></h1>
          <p className="hero-description">Thoughtfully discover rooms, flats, houses and shared spaces across the mountains — with clear details and direct enquiries.</p>
          <form className="search-panel" action="/search" method="get">
            <label>
              <span>LOCATION</span>
              <input name="location" placeholder="Where do you want to live?" defaultValue="Kullu–Manali" />
            </label>
            <label>
              <span>PROPERTY TYPE</span>
              <select name="type" defaultValue="any">
                <option value="any">Any property</option>
                <option value="room">Room</option>
                <option value="flat">Flat / Apartment</option>
                <option value="house">House / Cottage</option>
                <option value="pg">PG / Shared</option>
              </select>
            </label>
            <button type="submit">Explore homes <span>→</span></button>
          </form>
          <div className="hero-note"><span className="note-dot" /> Starting in Kullu–Manali, Himachal Pradesh</div>
        </div>
        <div className="hero-art" aria-label="Illustration of a mountain home">
          <div className="art-sun" />
          <div className="art-mountain mountain-back" />
          <div className="art-mountain mountain-front" />
          <div className="art-house">
            <div className="roof" />
            <div className="house-body"><div className="window window-one" /><div className="window window-two" /><div className="door" /></div>
          </div>
          <div className="art-caption"><span>01 / THE HIMALAYAS</span><b>Make room for life.</b></div>
        </div>
        <div className="hero-index">HIMACHAL PRADESH <span>—</span> INDIA</div>
      </section>

      <section className="trust-strip" aria-label="Marketplace principles">
        <div><b>Clear property details</b><span>Know what you are enquiring about</span></div>
        <div><b>Direct owner enquiries</b><span>Connect without the confusion</span></div>
        <div><b>Local-first discovery</b><span>Built around the places you know</span></div>
      </section>

      <section className="section" id="explore">
        <div className="section-heading">
          <div><div className="eyebrow dark"><span /> EXPLORE BY LIFESTYLE</div><h2>Space for every<br /><em>kind of living.</em></h2></div>
          <p>Whether you are moving for work, studying nearby or looking for a longer stay, start with the kind of space that suits you.</p>
        </div>
        <div className="category-grid">
          {categories.map((item) => <article className="category-card" key={item.number}>
            <div className="category-top"><span>{item.number} / 04</span><i>{item.icon}</i></div>
            <h3>{item.title}</h3><p>{item.detail}</p><a href="/search">Explore category <span>↗</span></a>
          </article>)}
        </div>
      </section>

      <section className="location-band">
        <div><div className="eyebrow"><span /> ROOTED IN THE MOUNTAINS</div><h2>Start local.<br /><em>Find anywhere.</em></h2><p>Our first launch area is Kullu–Manali. The platform is designed to grow across India, one neighbourhood at a time.</p></div>
        <div className="location-list">{locations.map((place, i) => <a href={`/search?location=${encodeURIComponent(place)}`} key={place}><span>0{i + 1}</span>{place}<b>↗</b></a>)}</div>
      </section>

      <section className="owner-section" id="owners">
        <div className="owner-card"><div className="eyebrow"><span /> FOR OWNERS & PROPERTY DEALERS</div><h2>Your property deserves<br />the <em>right people.</em></h2><p>Build your property presence, manage enquiries and keep availability up to date from one place.</p><a href="mailto:homes@anaira.in?subject=ANAIRA%20HOMES%20Property%20Listing" className="light-button">Register your interest <span>↗</span></a></div>
        <div className="owner-aside"><span className="aside-number">A / H</span><p>One platform for discovering spaces, managing listings and making better connections.</p><span className="aside-line" /></div>
      </section>

      <footer className="footer"><a className="brand footer-brand" href="/"><span className="brand-mark">A</span><span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></a><span>© {new Date().getFullYear()} Anaira Graphics & Digital Solution</span><span>Built for better living.</span></footer>
    </main>
  );
}
