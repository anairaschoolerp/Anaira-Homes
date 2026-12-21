"use server";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
function safeNext(value:FormDataEntryValue|null,fallback:string){const p=typeof value==="string"?value:"";return p.startsWith("/")&&!p.startsWith("//")?p:fallback;}
async function publicBaseUrl(){
 const productionUrl="https://anaira-homes-manali.vercel.app";
 const configured=process.env.NEXT_PUBLIC_SITE_URL?.trim();
 if(process.env.NODE_ENV==="production"){
  if(configured){try{const parsed=new URL(configured);if(parsed.protocol==="https:"&&!["localhost","127.0.0.1"].includes(parsed.hostname))return parsed.origin;}catch{}}
  return productionUrl;
 }
 if(configured)return configured.replace(/\/$/,"");
 const h=await headers();const host=h.get("x-forwarded-host")??h.get("host");
 if(!host)throw new Error("Set NEXT_PUBLIC_SITE_URL for Supabase email redirects.");
 const protocol=h.get("x-forwarded-proto")??(host.startsWith("localhost")?"http":"https");
 return protocol+"://"+host;
}
export async function signInAction(fd:FormData){const email=String(fd.get("email")??"").trim().toLowerCase();const password=String(fd.get("password")??"");const next=safeNext(fd.get("next"),"/account");if(!email||!password)redirect(next.startsWith("/admin")?"/admin/login?error=missing":"/login?error=missing");const s=await createClient();if(!s)redirect("/login?error=config");const {error}=await s.auth.signInWithPassword({email,password});if(error)redirect(next.startsWith("/admin")?"/admin/login?error=invalid":"/login?error=invalid");redirect(next);}
export async function signUpAction(fd:FormData){const name=String(fd.get("full_name")??"").trim();const email=String(fd.get("email")??"").trim().toLowerCase();const password=String(fd.get("password")??"");const next=safeNext(fd.get("next"),"/account");if(name.length<2||!email||password.length<10)redirect("/signup?error=invalid");const s=await createClient();if(!s)redirect("/signup?error=config");let base:string;try{base=await publicBaseUrl();}catch{redirect("/signup?error=config");}const {data,error}=await s.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:new URL("/auth/callback?next="+encodeURIComponent(next),base).toString()}});if(error)redirect("/signup?error=failed");if(data.session)redirect(next);redirect("/login?message=confirm");}
export async function signOutAction(){const s=await createClient();if(s)await s.auth.signOut();redirect("/");}
export async function createPropertyEnquiryAction(fd:FormData){const s=await createClient();if(!s)redirect("/login?error=config");const {data:c}=await s.auth.getClaims();const slug=String(fd.get("slug")??"");if(!c?.claims)redirect("/login?next="+encodeURIComponent("/properties/"+slug));const userId=String(c.claims.sub);const propertyId=String(fd.get("property_id")??"");const unitId=String(fd.get("unit_id")??"").trim();const message=String(fd.get("message")??"").trim();const visitDate=String(fd.get("preferred_visit_date")??"").trim();const phone=String(fd.get("customer_phone")??"").trim();const {data:profile}=await s.from("profiles").select("full_name,phone").eq("id",userId).maybeSingle();const name=String(profile?.full_name??c.claims.email??"Customer");const contactPhone=phone||String(profile?.phone??"").trim();const phoneDigits=Array.from(contactPhone).filter(ch=>ch>="0"&&ch<="9").join("");if(phoneDigits.length<7||phoneDigits.length>15||message.length<10||message.length>3000)redirect("/properties/"+slug+"?error=enquiry");if(unitId){const {data:unit}=await s.from("property_units").select("id").eq("id",unitId).eq("property_id",propertyId).eq("is_active",true).eq("availability_status","available").maybeSingle();if(!unit)redirect("/properties/"+slug+"?error=enquiry");}const {error}=await s.from("property_enquiries").insert({property_id:propertyId,unit_id:unitId||null,customer_user_id:userId,customer_name:name,customer_phone:contactPhone,customer_email:String(c.claims.email??""),message,preferred_visit_date:visitDate||null});if(error)redirect("/properties/"+slug+"?error=enquiry");revalidatePath("/account");redirect("/account?enquiry=sent");}

export async function resendConfirmationAction(fd:FormData){
 const email=String(fd.get("email")??"").trim().toLowerCase();
 if(!email||!email.includes("@"))redirect("/login?error=email-required");
 const s=await createClient();if(!s)redirect("/login?error=config");
 let base:string;try{base=await publicBaseUrl();}catch{redirect("/login?error=config");}
 const {error}=await s.auth.resend({type:"signup",email,options:{emailRedirectTo:new URL("/auth/callback?next=%2Faccount",base).toString()}});
 if(error)redirect("/login?error=resend");
 redirect("/login?message=resent");
}

export async function requestPropertyUnitBookingAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login?error=config");
 const {data:c}=await s.auth.getClaims();const slug=String(fd.get("slug")??"");if(!c?.claims)redirect("/login?next="+encodeURIComponent("/properties/"+slug));
 const unitId=String(fd.get("unit_id")??"");const checkIn=String(fd.get("check_in")??"");const checkOut=String(fd.get("check_out")??"");const guests=Number(fd.get("guest_count")||1);const note=String(fd.get("customer_note")??"").trim();
 if(!unitId||!/^\d{4}-\d{2}-\d{2}$/.test(checkIn)||!/^\d{4}-\d{2}-\d{2}$/.test(checkOut)||checkOut<=checkIn||!Number.isInteger(guests)||guests<1)redirect("/properties/"+slug+"?error=booking");
 const {error}=await s.rpc("request_property_unit_booking",{p_unit_id:unitId,p_check_in:checkIn,p_check_out:checkOut,p_guest_count:guests,p_customer_note:note||null});
 if(error)redirect("/properties/"+slug+"?error=booking");
 revalidatePath("/account");redirect("/account?booking=requested");
}
