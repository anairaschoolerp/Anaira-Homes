"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
function NavIcon({kind}:{kind:string}){
 if(kind==="home")return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.8 12 3.7l8.5 7.1v9.1h-6v-6h-5v6h-6z"/></svg>;
 if(kind==="explore")return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.2 4.2"/></svg>;
 if(kind==="vehicle")return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.2" cy="17.5" r="2.7"/><circle cx="18.5" cy="17.5" r="2.7"/><path d="M5.2 17.5 9 10h4l3 7.5M9 10l-2-3h4m5 10.5h-4m4-7 2-2h2"/></svg>;
 return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c.5-4 3.1-6 7.5-6s7 2 7.5 6z"/></svg>;
}
export default function PublicHeader({subtitle="FIND YOUR PLACE"}:{subtitle?:string}){
 const path=usePathname();
 const items=[{href:"/",label:"Home",kind:"home"},{href:"/search",label:"Explore",kind:"explore"},{href:"/vehicles",label:"Vehicle",kind:"vehicle"},{href:"/account",label:"Account",kind:"account"}];
 return <header className="public-header">
  <Link className="public-brand" href="/"><span className="public-brand-mark">A</span><span>ANAIRA <b>HOMES</b><small>{subtitle}</small></span></Link>
  <nav className="public-desktop-nav" aria-label="Main navigation">{items.map(i=><Link key={i.href} href={i.href} className={path===i.href?"active":""}>{i.label==="Vehicle"?"Vehicle Rental":i.label==="Explore"?"Explore Homes":i.label==="Account"?"My Account":i.label}</Link>)}</nav>
  <div className="public-header-actions"><Link className="public-list-cta" href="/owner">List your property <span>↗</span></Link></div>
  <nav className="public-bottom-nav" aria-label="Quick navigation">{items.map(i=><Link key={i.href} href={i.href} className={path===i.href||(i.href!=="/"&&path.startsWith(i.href+"/"))?"active":""}><span className="public-bottom-icon"><NavIcon kind={i.kind}/></span><small>{i.label}</small></Link>)}</nav>
 </header>;
}
