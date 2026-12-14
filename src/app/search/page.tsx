type SearchParams = Promise<{ location?: string; type?: string }>;

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const location = params.location?.trim() || "Kullu–Manali";
  const type = params.type || "any";
  return (
    <main className="search-page">
      <header className="site-header"><a className="brand" href="/"><span className="brand-mark">A</span><span>ANAIRA <b>HOMES</b><small>FIND YOUR PLACE</small></span></a><a className="owner-link" href="/">← Back to home</a></header>
      <section className="search-results-intro"><div className="eyebrow dark"><span /> PROPERTY DISCOVERY</div><h1>Find your next<br /><em>place to call home.</em></h1><p>Showing your search preferences for <b>{location}</b>.</p>
        <form className="results-filter" action="/search" method="get"><input name="location" aria-label="Location" defaultValue={location}/><select name="type" aria-label="Property type" defaultValue={type}><option value="any">Any property</option><option value="room">Room</option><option value="flat">Flat / Apartment</option><option value="house">House / Cottage</option><option value="pg">PG / Shared</option></select><button type="submit">Update search →</button></form>
      </section>
      <section className="empty-results"><div className="empty-icon">⌂</div><h2>Listings are being prepared.</h2><p>The property search interface is ready. Live listings will appear here after the property schema, location data and publication workflow are verified in the ANAIRA HOMES database.</p><a href="/">Return to homepage <span>↗</span></a></section>
      <footer className="footer"><span>© {new Date().getFullYear()} ANAIRA HOMES</span><span>Kullu–Manali launch area</span></footer>
    </main>
  );
}
