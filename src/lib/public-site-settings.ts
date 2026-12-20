import {createClient} from "@/lib/supabase/server";
export type PublicSiteSettings={
 brand_name:string;subtitle:string;location_label:string;contact_phone_1:string;contact_phone_2:string;
 navigation:{label:string;href:string;enabled:boolean}[];
};
const defaults:PublicSiteSettings={
 brand_name:"ANAIRA HOMES",subtitle:"RENT · STAY · RIDE · EXPLORE",location_label:"Kullu – Manali | Himachal Pradesh",
 contact_phone_1:"8626815783",contact_phone_2:"9736500084",
 navigation:[{label:"Home",href:"/",enabled:true},{label:"Stays",href:"/search",enabled:true},{label:"Vehicles",href:"/vehicles",enabled:true},{label:"Explore",href:"/search",enabled:true},{label:"How it Works",href:"/#why",enabled:true}]
};
export async function getPublicSiteSettings():Promise<PublicSiteSettings>{
 const s=await createClient();if(!s)return defaults;
 const {data}=await s.from("site_settings").select("settings").eq("setting_key","public_site").maybeSingle();
 return {...defaults,...(data?.settings??{})} as PublicSiteSettings;
}
