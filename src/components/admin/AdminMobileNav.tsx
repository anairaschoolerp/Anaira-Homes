"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
const items=[{href:"/admin",label:"Overview",icon:"◈"},{href:"/admin/enquiries",label:"Enquiries",icon:"✉"},{href:"/admin/properties",label:"Homes",icon:"⌂"},{href:"/admin/vehicles",label:"Rides",icon:"⌁"},{href:"/admin/more",label:"More",icon:"•••"}];
export default function AdminMobileNav(){const path=usePathname();return <nav className="admin-mobile-nav" aria-label="Super admin navigation">{items.map(x=><Link key={x.href} href={x.href} className={(x.href==="/admin"?path==="/admin":path===x.href||path.startsWith(x.href+"/"))?"active":""}><span>{x.icon}</span><small>{x.label}</small></Link>)}</nav>}
