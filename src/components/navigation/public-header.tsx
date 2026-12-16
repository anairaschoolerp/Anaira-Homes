"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useState} from "react";
export default function PublicHeader({subtitle="FIND YOUR PLACE"}:{subtitle?:string}){
 const [open,setOpen]=useState(false);const path=usePathname();
 const items=[{href:"/",label:"Home"},{href:"/search",label:"Explore Homes"},{href:"/vehicles",label:"Vehicle Rental"},{href:"/account",label:"My Account"}];
 return <header className="public-header">
  <Link className="public-brand" href="/" onClick={()=>setOpen(false)}><span className="public-brand-mark">A</span><span>ANAIRA <b>HOMES</b><small>{subtitle}</small></span></Link>
  <nav className="public-desktop-nav" aria-label="Main navigation">{items.map(i=><Link key={i.href} href={i.href} className={path===i.href?"active":""}>{i.label}</Link>)}</nav>
  <div className="public-header-actions"><Link className="public-list-cta" href="/owner">List your property <span>↗</span></Link><button className={"public-menu-toggle "+(open?"is-open":"")} type="button" aria-label={open?"Close menu":"Open menu"} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><i/><i/><i/></button></div>
  <nav className="public-bottom-nav" aria-label="Quick navigation">{items.map((i,n)=><Link key={i.href} href={i.href} onClick={()=>setOpen(false)} className={path===i.href?"active":""}><span>{["⌂","⌕","⌁","◯"][n]}</span><small>{["Home","Explore","Vehicle","Account"][n]}</small></Link>)}</nav>
  {open&&<><button className="public-menu-scrim" aria-label="Close navigation" onClick={()=>setOpen(false)}/><nav className="public-mobile-menu" aria-label="Mobile navigation"><div className="public-menu-top"><span>EXPLORE ANAIRA</span><button onClick={()=>setOpen(false)} aria-label="Close">×</button></div>{items.map((i,n)=><Link key={i.href} href={i.href} onClick={()=>setOpen(false)} className={path===i.href?"active":""}><small>0{n+1}</small>{i.label}<b>↗</b></Link>)}<div className="public-menu-foot">STAY DIFFERENT. TRAVEL FREELY.<span>ANAIRA HOMES · KULLU–MANALI</span></div></nav></>}
 </header>;
}
