"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {createClient as createSupabaseAdminClient} from "@supabase/supabase-js";
async function adminClient(superOnly=true){const s=await createClient();if(!s)redirect("/admin/login");const {data}=await s.auth.getClaims();if(!data?.claims)redirect("/admin/login");const uid=String(data.claims.sub);const {data:r}=await s.from("user_roles").select("role").eq("user_id",uid).maybeSingle();if(!r||!(superOnly?r.role==="super_admin":["admin","super_admin"].includes(r.role)))redirect("/admin/login?error=unauthorized");return s;}
export async function reviewPropertyAction(fd:FormData){const s=await adminClient(false);const id=String(fd.get("id")??"");const listing=String(fd.get("listing_status")??"");const verification=String(fd.get("verification_status")??"");const featured=fd.get("is_featured")==="on";const reason=String(fd.get("reason")??"").slice(0,500);const {error}=await s.rpc("admin_review_property",{p_property_id:id,p_listing_status:listing,p_verification_status:verification,p_is_featured:featured,p_reason:reason||null});if(error)redirect("/admin/properties?error=review");revalidatePath("/");revalidatePath("/search");revalidatePath("/admin/properties");redirect("/admin/properties?updated=1");}
export async function verifyOwnerAction(fd:FormData){const s=await adminClient(false);const id=String(fd.get("id")??"");const status=String(fd.get("status")??"");const reason=String(fd.get("reason")??"").slice(0,500);const {error}=await s.rpc("admin_verify_owner",{p_business_id:id,p_status:status,p_reason:reason||null});if(error)redirect("/admin/owners?error=verify");revalidatePath("/admin/owners");redirect("/admin/owners?updated=1");}
export async function changeUserRoleAction(fd:FormData){const s=await adminClient(true);const id=String(fd.get("id")??"");const role=String(fd.get("role")??"");const {error}=await s.rpc("admin_set_user_role",{p_user_id:id,p_role:role});if(error)redirect("/admin/users?error=role");revalidatePath("/admin/users");redirect("/admin/users?updated=1");}
export async function createLocationAction(fd:FormData){const s=await adminClient();const name=String(fd.get("name")??"").trim();const slug=String(fd.get("slug")??"").trim().toLowerCase();const level=String(fd.get("level")??"");const parent=String(fd.get("parent_id")??"").trim()||null;const {error}=await s.rpc("admin_save_location",{p_name:name,p_slug:slug,p_level:level,p_parent_id:parent,p_country_code:"IN"});if(error)redirect("/admin/settings?error=location");revalidatePath("/admin/settings");redirect("/admin/settings?updated=1");}
export async function createCategoryAction(fd:FormData){const s=await adminClient();const name=String(fd.get("name")??"").trim();const slug=String(fd.get("slug")??"").trim().toLowerCase();const description=String(fd.get("description")??"").trim()||null;const {error}=await s.rpc("admin_save_category",{p_name:name,p_slug:slug,p_description:description});if(error)redirect("/admin/settings?error=category");revalidatePath("/admin/settings");redirect("/admin/settings?updated=1");}

export async function createAdminPropertyAction(fd:FormData){
 const s=await adminClient(false);
 const value=(key:string)=>String(fd.get(key)??"").trim();
 const ownerBusinessId=value("owner_business_id")||null;
 const title=value("title");
 const type=value("property_type");
 const locationId=value("location_id");
 const rent=Number(value("rent_amount"));
 const deposit=Number(value("security_deposit")||0);
 const rentPeriod=value("rent_period")||"month";
 const listingChoice=value("listing_status");
 const images=fd.getAll("images").filter((file):file is File=>file instanceof File&&file.size>0);
 if(title.length<8||title.length>140||!["room","flat","house","pg","sharing","shop","showroom","office","warehouse","restaurant","commercial_building"].includes(type)||!locationId||!Number.isFinite(rent)||rent<0||!Number.isFinite(deposit)||deposit<0||!["day","week","month","year"].includes(rentPeriod)||!["draft","pending_review","published"].includes(listingChoice)||images.length>8) redirect("/admin/properties/new?error=details");
 if(images.some(file=>!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)||file.size>10*1024*1024)) redirect("/admin/properties/new?error=images");
 const [{data:business},{data:category},{data:location}]=await Promise.all([
  ownerBusinessId ? s.from("owner_businesses").select("id,owner_user_id,verification_status").eq("id",ownerBusinessId).maybeSingle() : Promise.resolve({data:null}),
  s.from("property_categories").select("id").eq("slug",type).eq("is_active",true).maybeSingle(),
  s.from("locations").select("id").eq("id",locationId).eq("is_active",true).maybeSingle()
 ]);
 if((ownerBusinessId&&!business)||!category||!location||business?.verification_status==="suspended") redirect("/admin/properties/new?error=selection");
 const canPublish=!ownerBusinessId||business?.verification_status==="verified";
 const listingStatus=listingChoice==="published"&&canPublish?"published":listingChoice==="published"?"pending_review":listingChoice;
 const verificationStatus=canPublish&&listingStatus==="published"?"verified":"pending";
 const slugBase=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,85)||"property";
 const slug=slugBase+"-"+crypto.randomUUID().slice(0,8);
 const numberOrNull=(key:string)=>value(key)===""?null:Number(value(key));
 const amenities=fd.getAll("amenities").map(String).filter(x=>x.length<=50);
 const suitableFor=fd.getAll("suitable_for").map(String).filter(x=>["students","working_professionals","families","couples","bachelors","tourists"].includes(x));
 const insert={
  owner_business_id:business?.id??null,category_id:category.id,location_id:location.id,title,slug,
  description:value("description")||null,property_type:type,address_text:value("address_text")||null,
  rent_amount:rent,rent_period:rentPeriod,security_deposit:deposit,
  bedrooms:numberOrNull("bedrooms"),bathrooms:numberOrNull("bathrooms"),
  furnishing_status:value("furnishing_status")||null,amenities,
  room_configuration:value("room_configuration")||null,bathroom_type:value("bathroom_type")||null,
  kitchen_type:value("kitchen_type")||null,floor_number:numberOrNull("floor_number"),
  total_floors:numberOrNull("total_floors"),area_sqft:numberOrNull("area_sqft"),frontage_ft:numberOrNull("frontage_ft"),power_load_kw:numberOrNull("power_load_kw"),parking_spaces:numberOrNull("parking_spaces"),washroom_count:numberOrNull("washroom_count"),commercial_use:value("commercial_use")||null,
  suitable_for:suitableFor,gender_preference:value("gender_preference")||null,
  food_included:fd.get("food_included")==="on",available_from:value("available_from")||null,
  contact_name:value("contact_name")||null,contact_phone:value("contact_phone")||null,contact_whatsapp:value("contact_whatsapp")||null,managed_by_admin:!business,
  availability_status:"available",listing_status:listingStatus,
  verification_status:verificationStatus,is_featured:fd.get("is_featured")==="on"&&verificationStatus==="verified",
  published_at:listingStatus==="published"?new Date().toISOString():null
 };
 const {data:property,error}=await s.from("properties").insert(insert).select("id,slug").single();
 if(error||!property) redirect("/admin/properties/new?error=save");
 const uploadedPaths:string[]=[];
 for(let i=0;i<images.length;i++){
  const file=images[i];const ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1];
  const path=(business?.owner_user_id??"admin")+"/"+property.id+"/"+crypto.randomUUID()+"."+ext;
  const {error:uploadError}=await s.storage.from("property-media").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){await s.storage.from("property-media").remove(uploadedPaths);await s.from("properties").delete().eq("id",property.id);redirect("/admin/properties/new?error=upload");}
  uploadedPaths.push(path);
  const {error:mediaError}=await s.from("property_media").insert({property_id:property.id,storage_path:path,alt_text:title,is_cover:i===0,sort_order:i});
  if(mediaError){await s.storage.from("property-media").remove(uploadedPaths);await s.from("properties").delete().eq("id",property.id);redirect("/admin/properties/new?error=media");}
 }
 await s.from("admin_audit_logs").insert({actor_user_id:String((await s.auth.getClaims()).data?.claims?.sub??""),action:"property_created",entity_type:"property",entity_id:property.id,details:{source:"super_admin",owner_linked:Boolean(business),listing_status:listingStatus,media_count:images.length}});
 revalidatePath("/");revalidatePath("/search");revalidatePath("/admin");revalidatePath("/admin/properties");
 redirect("/admin/properties?created=1");
}

export async function reviewVehicleDocumentAction(fd:FormData){
 const s=await adminClient(false);const id=String(fd.get("document_id")??"");const status=String(fd.get("status")??"");const reason=String(fd.get("reason")??"").slice(0,500);
 if(!id||!["pending","verified","rejected","expired"].includes(status))redirect("/admin/vehicles?error=document");
 const {error}=await s.from("vehicle_documents").update({verification_status:status,verified_by:status==="verified"?String((await s.auth.getClaims()).data?.claims?.sub??""):null,verified_at:status==="verified"?new Date().toISOString():null,rejection_reason:reason||null}).eq("id",id);
 if(error)redirect("/admin/vehicles?error=document");revalidatePath("/admin/vehicles");redirect("/admin/vehicles?updated=document");
}
export async function reviewVehicleAdminAction(fd:FormData){
 const s=await adminClient(false);const id=String(fd.get("vehicle_id")??"");const listing=String(fd.get("listing_status")??"pending_review");const verification=String(fd.get("verification_status")??"pending");
 const insurance=String(fd.get("insurance_status")??"pending");const puc=String(fd.get("puc_status")??"pending");const permit=String(fd.get("permit_status")??"pending");const reason=String(fd.get("reason")??"").slice(0,500);
 const {error}=await s.rpc("admin_review_vehicle",{p_vehicle_id:id,p_listing_status:listing,p_verification_status:verification,p_insurance_status:insurance,p_puc_status:puc,p_permit_status:permit,p_reason:reason||null});
 if(error)redirect("/admin/vehicles?error=review");revalidatePath("/admin/vehicles");revalidatePath("/vehicles");redirect("/admin/vehicles?updated=vehicle");
}

export async function reviewVehicleDamageAction(fd:FormData){
 const s=await adminClient();const id=String(fd.get("damage_id")??"");const status=String(fd.get("status")??"");const note=String(fd.get("resolution_note")??"").slice(0,1000);
 if(!id||!["reported","under_review","accepted","rejected","resolved"].includes(status))redirect("/admin/vehicles?error=damage");
 const {error}=await s.from("vehicle_damage_reports").update({status,resolution_note:note||null,resolved_at:["resolved","accepted","rejected"].includes(status)?new Date().toISOString():null}).eq("id",id);
 if(error)redirect("/admin/vehicles?error=damage");revalidatePath("/admin/vehicles");redirect("/admin/vehicles?updated=damage");
}

export async function updatePropertyEnquiryAdminAction(fd:FormData){
 const s=await adminClient(false);
 const id=String(fd.get("id")??"");
 const status=String(fd.get("status")??"");
 const note=String(fd.get("owner_note")??"").trim().slice(0,2000)||null;
 const allowed=["NEW","CONTACTED","VISIT_REQUESTED","VISIT_SCHEDULED","VISITED","NEGOTIATION","CONVERTED","CLOSED"];
 if(!id||!allowed.includes(status))redirect("/admin/enquiries?error=status");
 const {error}=await s.from("property_enquiries").update({status,owner_note:note,updated_at:new Date().toISOString()}).eq("id",id);
 if(error)redirect("/admin/enquiries?error=save");
 revalidatePath("/admin");revalidatePath("/admin/enquiries");revalidatePath("/account");
 redirect("/admin/enquiries?updated=1");
}

export async function savePublicSiteSettingsAction(fd:FormData){
 const s=await adminClient(true);
 const value=(key:string,fallback="")=>String(fd.get(key)??fallback).trim();
 const phone=(key:string,fallback:string)=>{const raw=value(key,fallback);return raw.replace(/[^0-9+]/g,"").slice(0,16)};
 const navLabels=["Home","Stays","Vehicles","Explore","How it Works"];
 const navDefaults=["/","/search","/vehicles","/search","/#why"];
 const navigation=navLabels.map((label,i)=>({label:value("nav_label_"+i,label).slice(0,40),href:(value("nav_href_"+i,navDefaults[i]).startsWith("/")?value("nav_href_"+i,navDefaults[i]):navDefaults[i]).slice(0,120),enabled:fd.get("nav_enabled_"+i)==="on"}));
 const settings={
  brand_name:value("brand_name","ANAIRA HOMES").slice(0,60),
  subtitle:value("subtitle","RENT · STAY · RIDE · EXPLORE").slice(0,100),
  location_label:value("location_label","Kullu – Manali | Himachal Pradesh").slice(0,120),
  contact_phone_1:phone("contact_phone_1","8626815783"),
  contact_phone_2:phone("contact_phone_2","9736500084"),
  support_label:value("support_label","Help & Support").slice(0,40),
  support_whatsapp:phone("support_whatsapp",""),
  hero_kicker:value("hero_kicker","PROPERTY & VEHICLE RENTALS").slice(0,100),
  hero_title:value("hero_title","Stay · Ride · Explore").slice(0,100),
  hero_location:value("hero_location","Kullu – Manali").slice(0,100),
  hero_description:value("hero_description","Rent Homes, Cottages, Apartments, Bikes & Scooty all in one place with Anaira Homes.").slice(0,300),
  property_section_title:value("property_section_title","Popular Stays in Kullu – Manali").slice(0,100),
  property_section_description:value("property_section_description","Verified stays, cottages and homestays from local hosts.").slice(0,200),
  vehicle_section_title:value("vehicle_section_title","Popular Vehicle Rentals").slice(0,100),
  vehicle_section_description:value("vehicle_section_description","Rent bikes and scooty for your Kullu – Manali trip.").slice(0,200),
  why_title:value("why_title","Why Choose Anaira Homes?").slice(0,100),
  show_property_search:fd.get("show_property_search")==="on",
  show_vehicle_search:fd.get("show_vehicle_search")==="on",
  show_categories:fd.get("show_categories")==="on",
  show_owner_banners:fd.get("show_owner_banners")==="on",
  show_popular_stays:fd.get("show_popular_stays")==="on",
  show_popular_vehicles:fd.get("show_popular_vehicles")==="on",
  show_why_choose_us:fd.get("show_why_choose_us")==="on",
  show_footer:fd.get("show_footer")==="on",
  navigation
 };
 if(settings.contact_phone_1.length<10||settings.contact_phone_2.length<10)redirect("/admin/settings?error=phone");
 const {error}=await s.from("site_settings").upsert({setting_key:"public_site",settings,updated_by:String((await s.auth.getClaims()).data?.claims?.sub??""),updated_at:new Date().toISOString()},{onConflict:"setting_key"});
 if(error)redirect("/admin/settings?error=save");
 for(const path of ["/","/search","/vehicles","/admin/settings"])revalidatePath(path);
 redirect("/admin/settings?updated=site");
}

export async function createVehicleCategoryAction(fd:FormData){
 const s=await adminClient(true);
 const name=String(fd.get("name")??"").trim().slice(0,80);
 const slug=String(fd.get("slug")??"").trim().toLowerCase().slice(0,80);
 const vehicleClass=String(fd.get("vehicle_class")??"");
 if(name.length<2||!/^[a-z0-9-]+$/.test(slug)||!["scooter","motorcycle","electric_scooter","electric_motorcycle"].includes(vehicleClass))redirect("/admin/settings?error=vehicle-category");
 const {error}=await s.from("vehicle_categories").insert({name,slug,vehicle_class:vehicleClass,is_active:true});
 if(error)redirect("/admin/settings?error=vehicle-category");
 revalidatePath("/admin/settings");revalidatePath("/vehicles");revalidatePath("/");
 redirect("/admin/settings?updated=vehicle-category");
}

export async function reviewPropertyUnitBookingAdminAction(fd:FormData){
 const s=await adminClient(false);const id=String(fd.get("booking_id")??"");const decision=String(fd.get("decision")??"");const note=String(fd.get("owner_note")??"").trim().slice(0,1000);
 if(!id||!["confirm","reject"].includes(decision))redirect("/admin/inventory?error=booking");
 const {error}=await s.rpc("review_property_unit_booking",{p_booking_id:id,p_decision:decision,p_owner_note:note||null});
 if(error)redirect("/admin/inventory?error=booking");
 revalidatePath("/admin/inventory");revalidatePath("/owner/unit-bookings");revalidatePath("/account");revalidatePath("/search");redirect("/admin/inventory?booking=updated");
}


export async function createAdminVehicleAction(fd:FormData){
 const s=await adminClient(false);
 const v=(key:string)=>String(fd.get(key)??"").trim();
 const title=v("title"),brand=v("brand"),model=v("model"),categoryId=v("category_id"),locationId=v("location_id"),ownerBusinessId=v("owner_business_id");
 const rent=Number(v("rent_day")),deposit=Number(v("security_deposit")||0);
 const fuel=v("fuel_type"),transmission=v("transmission")||null;
 const images=fd.getAll("images").filter((f):f is File=>f instanceof File&&f.size>0);
 const docs=[["registration_certificate",fd.get("rc_file"),v("rc_valid_until")],["insurance",fd.get("insurance_file"),v("insurance_valid_until")],["pollution_certificate",fd.get("puc_file"),v("puc_valid_until")],["permit",fd.get("permit_file"),v("permit_valid_until")]] as const;
 const requiredDocs=docs.slice(0,3);
 if(title.length<5||title.length>140||!brand||!model||!ownerBusinessId||!categoryId||!locationId||!v("pickup_address")||!Number.isFinite(rent)||rent<0||!Number.isFinite(deposit)||deposit<0||!["petrol","electric","hybrid"].includes(fuel)||(transmission&&!["automatic","manual"].includes(transmission)))redirect("/admin/vehicles/new?error=details");
 if(images.length>8||images.some(f=>!["image/jpeg","image/png","image/webp","image/avif"].includes(f.type)||f.size>10*1024*1024))redirect("/admin/vehicles/new?error=files");
 if(requiredDocs.some(([,f])=>!(f instanceof File)||f.size===0||f.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(f.type))||docs.slice(3).some(([,f])=>f instanceof File&&f.size>0&&(f.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(f.type))))redirect("/admin/vehicles/new?error=documents");
 const today=new Date().toISOString().slice(0,10);
 if(!v("insurance_valid_until")||v("insurance_valid_until")<today||!v("puc_valid_until")||v("puc_valid_until")<today||(fd.get("permit_file") instanceof File&&(fd.get("permit_file") as File).size>0&&(!v("permit_valid_until")||v("permit_valid_until")<today)))redirect("/admin/vehicles/new?error=expiry");
 const [{data:business},{data:category},{data:location}]=await Promise.all([
  s.from("owner_businesses").select("id,owner_user_id,verification_status").eq("id",ownerBusinessId).maybeSingle(),
  s.from("vehicle_categories").select("id").eq("id",categoryId).eq("is_active",true).maybeSingle(),
  s.from("locations").select("id").eq("id",locationId).eq("is_active",true).maybeSingle()
 ]);
 if(!business||business.verification_status==="suspended"||!category||!location)redirect("/admin/vehicles/new?error=selection");
 const slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,75)+"-"+crypto.randomUUID().slice(0,8);
 const {data:vehicle,error}=await s.from("vehicles").insert({
  owner_business_id:business.id,category_id:category.id,location_id:location.id,title,slug,brand,model,
  variant:v("variant")||null,manufacture_year:v("manufacture_year")?Number(v("manufacture_year")):null,
  registration_number:v("registration_number")||null,engine_cc:v("engine_cc")?Number(v("engine_cc")):null,
  fuel_type:fuel,transmission,colour:v("colour")||null,battery_range_km:v("battery_range_km")?Number(v("battery_range_km")):null,
  rent_hour:v("rent_hour")?Number(v("rent_hour")):null,rent_six_hours:v("rent_six_hours")?Number(v("rent_six_hours")):null,
  rent_day:rent,rent_week:v("rent_week")?Number(v("rent_week")):null,rent_month:v("rent_month")?Number(v("rent_month")):null,
  security_deposit:deposit,included_km_per_day:v("included_km_per_day")?Number(v("included_km_per_day")):null,
  extra_km_charge:v("extra_km_charge")?Number(v("extra_km_charge")):null,pickup_address:v("pickup_address"),
  delivery_available:fd.get("delivery_available")==="on",delivery_fee:Number(v("delivery_fee")||0),helmet_count:Number(v("helmet_count")||0),
  description:v("description")||null,rules:v("rules")||null,listing_status:"pending_review",verification_status:"pending",availability_status:"available"
 }).select("id").single();
 if(error||!vehicle)redirect("/admin/vehicles/new?error=save");
 const mediaPaths:string[]=[];const documentPaths:string[]=[];
 for(let i=0;i<images.length;i++){
  const file=images[i],ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1],path="admin/"+vehicle.id+"/"+crypto.randomUUID()+"."+ext;
  const up=await s.storage.from("vehicle-media").upload(path,file,{contentType:file.type,upsert:false});
  if(up.error)continue;mediaPaths.push(path);
  const ins=await s.from("vehicle_media").insert({vehicle_id:vehicle.id,storage_path:path,alt_text:title,is_cover:i===0,sort_order:i});
  if(ins.error){await s.storage.from("vehicle-media").remove([path]);mediaPaths.pop();}
 }
 let requiredUploaded=0;
 for(const [type,raw,validUntil] of docs){
  if(!(raw instanceof File)||raw.size===0)continue;
  const ext=raw.type==="application/pdf"?"pdf":raw.type==="image/jpeg"?"jpg":"png",path="admin/"+vehicle.id+"/"+type+"-"+crypto.randomUUID()+"."+ext;
  const up=await s.storage.from("vehicle-documents").upload(path,raw,{contentType:raw.type,upsert:false});if(up.error)continue;
  documentPaths.push(path);
  const ins=await s.from("vehicle_documents").insert({vehicle_id:vehicle.id,document_type:type,storage_path:path,verification_status:"pending",valid_until:validUntil||null});
  if(ins.error){await s.storage.from("vehicle-documents").remove([path]);documentPaths.pop();}else if(type!=="permit")requiredUploaded++;
 }
 if(requiredUploaded!==3){
  if(mediaPaths.length)await s.storage.from("vehicle-media").remove(mediaPaths);
  if(documentPaths.length)await s.storage.from("vehicle-documents").remove(documentPaths);
  await s.from("vehicles").delete().eq("id",vehicle.id);
  redirect("/admin/vehicles/new?error=document-upload");
 }
 await s.from("admin_audit_logs").insert({actor_user_id:String((await s.auth.getClaims()).data?.claims?.sub??""),action:"vehicle_created",entity_type:"vehicle",entity_id:vehicle.id,details:{owner_business_id:business.id,listing_status:"pending_review",media_count:mediaPaths.length,documents_uploaded:requiredUploaded}});
 revalidatePath("/admin");revalidatePath("/admin/vehicles");revalidatePath("/vehicles");revalidatePath("/");
 redirect("/admin/vehicles?created=1");
}


export async function createAdminAccountAction(fd:FormData){
 const s=await adminClient(true);
 const email=String(fd.get("email")??"").trim().toLowerCase();
 const password=String(fd.get("password")??"");
 const fullName=String(fd.get("full_name")??"").trim().slice(0,100);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>128||fullName.length<2)redirect("/admin/users?error=create-details");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!serviceKey)redirect("/admin/users?error=create-config");
 const admin=createSupabaseAdminClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:fullName}});
 if(error||!data.user)redirect("/admin/users?error=create-user");
 const {error:roleError}=await s.rpc("admin_set_user_role",{p_user_id:data.user.id,p_role:"admin"});
 if(roleError){await admin.auth.admin.deleteUser(data.user.id);redirect("/admin/users?error=create-role");}
 await s.from("admin_audit_logs").insert({actor_user_id:String((await s.auth.getClaims()).data?.claims?.sub??""),action:"admin.account_created",entity_type:"user",entity_id:data.user.id,details:{email,full_name:fullName,role:"admin"}});
 revalidatePath("/admin/users");revalidatePath("/admin");redirect("/admin/users?created=1");
}

export async function saveCommissionSettingAction(fd:FormData){
 const s=await adminClient(true);
 const bookingType=String(fd.get("booking_type")??"");
 const commissionType=String(fd.get("commission_type")??"");
 const rawValue=String(fd.get("commission_value")??"");
 const ownerBusinessId=String(fd.get("owner_business_id")??"").trim()||null;
 const value=Number(rawValue);
 if(!["property","vehicle"].includes(bookingType)||!["percentage","fixed"].includes(commissionType)||!Number.isFinite(value)||value<0||(commissionType==="percentage"&&value>100)||value>10000000)redirect("/admin/commissions?error=details");
 const uid=String((await s.auth.getClaims()).data?.claims?.sub??"");
 const {error}=await s.from("marketplace_commission_settings").upsert({
  booking_type:bookingType,owner_business_id:ownerBusinessId,commission_type:commissionType,
  commission_value:value,is_active:fd.get("is_active")==="on",effective_from:new Date().toISOString(),
  updated_by:uid,created_by:uid,updated_at:new Date().toISOString()
 },{onConflict:"booking_type,owner_business_id"});
 if(error)redirect("/admin/commissions?error=save");
 await s.from("admin_audit_logs").insert({actor_user_id:uid,action:"commission.setting_saved",entity_type:"commission_setting",details:{booking_type:bookingType,owner_business_id:ownerBusinessId,commission_type:commissionType,commission_value:value,is_active:fd.get("is_active")==="on"}});
 revalidatePath("/admin/commissions");redirect("/admin/commissions?updated=setting");
}
export async function markCommissionPaidAction(fd:FormData){
 const s=await adminClient(true);const id=String(fd.get("ledger_id")??"");
 const reference=String(fd.get("payment_reference")??"").trim().slice(0,120);
 const notes=String(fd.get("notes")??"").trim().slice(0,1000);
 if(!id)redirect("/admin/commissions?error=payment");
 const {data:entry,error}=await s.from("marketplace_commission_ledger").update({status:"paid",payment_reference:reference||null,notes:notes||null,paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",id).eq("status","due").select("id").maybeSingle();
 if(error||!entry)redirect("/admin/commissions?error=payment");
 const uid=String((await s.auth.getClaims()).data?.claims?.sub??"");
 await s.from("admin_audit_logs").insert({actor_user_id:uid,action:"commission.mark_paid",entity_type:"commission_ledger",entity_id:id,details:{payment_reference:reference||null}});
 revalidatePath("/admin/commissions");redirect("/admin/commissions?updated=paid");
}
