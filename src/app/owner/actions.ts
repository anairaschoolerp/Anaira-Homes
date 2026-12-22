"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
async function signedIn(){const s=await createClient();if(!s)redirect("/login?error=config");const {data}=await s.auth.getClaims();if(!data?.claims)redirect("/login?next=/owner");return {s,userId:String(data.claims.sub),email:String(data.claims.email??"")};}
function val(fd:FormData,k:string){return String(fd.get(k)??"").trim();}
export async function saveOwnerBusinessAction(fd:FormData){const {s,userId,email}=await signedIn();const name=val(fd,"business_name");const type=val(fd,"business_type");const phone=val(fd,"contact_phone");const address=val(fd,"address");if(name.length<2||!["individual_owner","property_dealer","property_manager"].includes(type))redirect("/owner?error=details");const {data:existing}=await s.from("owner_businesses").select("id").eq("owner_user_id",userId).limit(1).maybeSingle();let error;if(existing){({error}=await s.from("owner_businesses").update({business_name:name,business_type:type,contact_phone:phone||null,email:email||null,address:address||null}).eq("id",existing.id));}else{({error}=await s.from("owner_businesses").insert({owner_user_id:userId,business_name:name,business_type:type,contact_phone:phone||null,email:email||null,address:address||null}));}if(error)redirect("/owner?error=save");revalidatePath("/owner");redirect("/owner?updated=1");}
export async function createPropertyAction(fd:FormData){const {s,userId}=await signedIn();const title=val(fd,"title");const type=val(fd,"property_type");const locationId=val(fd,"location_id");const rent=Number(val(fd,"rent_amount"));const deposit=Number(val(fd,"security_deposit")||0);const rentPeriod=val(fd,"rent_period");const description=val(fd,"description");const address=val(fd,"address_text");const bedrooms=val(fd,"bedrooms");const bathrooms=val(fd,"bathrooms");const furnishing=val(fd,"furnishing_status");const available=val(fd,"available_from")||null;const amenities=fd.getAll("amenities").map(String).filter(x=>x.length<50);if(title.length<8||!["room","flat","house","pg","sharing","shop","showroom","office","warehouse","restaurant","commercial_building"].includes(type)||!locationId||!Number.isFinite(rent)||rent<0||!["day","week","month","year"].includes(rentPeriod))redirect("/owner/properties/new?error=details");const {data:business}=await s.from("owner_businesses").select("id,verification_status").eq("owner_user_id",userId).limit(1).maybeSingle();if(!business)redirect("/owner?error=business");if(business.verification_status==="suspended")redirect("/owner?error=suspended");const {data:category}=await s.from("property_categories").select("id").eq("slug",type).maybeSingle();let categoryId=category?.id;if(!categoryId){const {data:categories}=await s.from("property_categories").select("id,slug,name");categoryId=categories?.find(x=>x.slug===type||x.name.toLowerCase().includes(type))?.id;}if(!categoryId)redirect("/owner/properties/new?error=category");const slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,85)+"-"+crypto.randomUUID().slice(0,8);const {data:property,error}=await s.from("properties").insert({owner_business_id:business.id,category_id:categoryId,location_id:locationId,title,slug,description:description||null,property_type:type,address_text:address||null,rent_amount:rent,rent_period:rentPeriod,security_deposit:deposit,bedrooms:bedrooms?Number(bedrooms):null,bathrooms:bathrooms?Number(bathrooms):null,furnishing_status:furnishing||null,amenities,available_from:available,area_sqft:val(fd,"area_sqft")?Number(val(fd,"area_sqft")):null,floor_number:val(fd,"floor_number")?Number(val(fd,"floor_number")):null,total_floors:val(fd,"total_floors")?Number(val(fd,"total_floors")):null,frontage_ft:val(fd,"frontage_ft")?Number(val(fd,"frontage_ft")):null,power_load_kw:val(fd,"power_load_kw")?Number(val(fd,"power_load_kw")):null,parking_spaces:val(fd,"parking_spaces")?Number(val(fd,"parking_spaces")):null,washroom_count:val(fd,"washroom_count")?Number(val(fd,"washroom_count")):null,commercial_use:val(fd,"commercial_use")||null,listing_status:"pending_review",verification_status:"pending",is_featured:false}).select("id,slug").single();if(error||!property)redirect("/owner/properties/new?error=save");const images=fd.getAll("images").filter((f):f is File=>f instanceof File&&f.size>0);if(images.length>8){await s.from("properties").delete().eq("id",property.id);redirect("/owner/properties/new?error=images");}let uploaded=0;for(let i=0;i<images.length;i++){const file=images[i];if(!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)||file.size>10*1024*1024)continue;const ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1];const path=userId+"/"+property.id+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await s.storage.from("property-media").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)continue;const {error:mediaError}=await s.from("property_media").insert({property_id:property.id,storage_path:path,alt_text:title,is_cover:uploaded===0,sort_order:uploaded});if(mediaError){await s.storage.from("property-media").remove([path]);continue;}uploaded++;}revalidatePath("/owner");revalidatePath("/search");redirect("/owner?created=1");}
export async function updateEnquiryAction(fd:FormData){const {s,userId}=await signedIn();const id=val(fd,"id");const status=val(fd,"status");const note=val(fd,"owner_note");if(!["NEW","CONTACTED","VISIT_REQUESTED","VISIT_SCHEDULED","VISITED","NEGOTIATION","CONVERTED","CLOSED"].includes(status))redirect("/owner/enquiries?error=status");const {data:row}=await s.from("property_enquiries").select("id").eq("id",id).eq("owner_user_id",userId).maybeSingle();if(!row)redirect("/owner/enquiries?error=notfound");const {error}=await s.from("property_enquiries").update({status,owner_note:note||null}).eq("id",id).eq("owner_user_id",userId);if(error)redirect("/owner/enquiries?error=update");revalidatePath("/owner/enquiries");revalidatePath("/account");redirect("/owner/enquiries?updated=1");}
export async function updatePropertyAvailabilityAction(fd:FormData){const {s,userId}=await signedIn();const id=val(fd,"id");const status=val(fd,"availability_status");if(!["available","unavailable"].includes(status))redirect("/owner?error=availability");const {data:business}=await s.from("owner_businesses").select("id").eq("owner_user_id",userId).limit(1).maybeSingle();if(!business)redirect("/owner");const {error}=await s.from("properties").update({availability_status:status,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_business_id",business.id).neq("availability_status","rented");if(error)redirect("/owner?error=availability");revalidatePath("/owner");revalidatePath("/search");revalidatePath("/");redirect("/owner?availability=updated");}
export async function startPropertyRentalAction(fd:FormData){const {s}=await signedIn();const id=val(fd,"id");const tenant=val(fd,"tenant_name");const phone=val(fd,"tenant_phone");const start=val(fd,"start_date");const expected=val(fd,"expected_end_date")||null;const notes=val(fd,"notes");if(!id||tenant.length<2||!/^\d{4}-\d{2}-\d{2}$/.test(start)||(expected&&expected<start))redirect("/owner?error=rental-details");const {error}=await s.rpc("start_property_rental",{p_property_id:id,p_tenant_name:tenant,p_tenant_phone:phone||null,p_start_date:start,p_expected_end_date:expected,p_notes:notes||null});if(error)redirect("/owner?error=rental-start");revalidatePath("/owner");revalidatePath("/search");revalidatePath("/");redirect("/owner?rental=started");}
export async function finishPropertyRentalAction(fd:FormData){const {s}=await signedIn();const id=val(fd,"id");const end=val(fd,"actual_end_date");const next=val(fd,"next_availability");const notes=val(fd,"notes");if(!id||!/^\d{4}-\d{2}-\d{2}$/.test(end)||!["available","unavailable"].includes(next))redirect("/owner?error=checkout-details");const {error}=await s.rpc("finish_property_rental",{p_property_id:id,p_actual_end_date:end,p_next_availability:next,p_notes:notes||null});if(error)redirect("/owner?error=rental-finish");revalidatePath("/owner");revalidatePath("/search");revalidatePath("/");redirect("/owner?rental=finished");}

export async function createVehicleAction(fd:FormData){
 const {s,userId}=await signedIn();
 const v=(k:string)=>String(fd.get(k)??"").trim();
 const title=v("title"),brand=v("brand"),model=v("model"),categoryId=v("category_id"),locationId=v("location_id");
 const rent=Number(v("rent_day")),deposit=Number(v("security_deposit")||0);
 const fuel=v("fuel_type"),transmission=v("transmission")||null;
 const images=fd.getAll("images").filter((f):f is File=>f instanceof File&&f.size>0);
 const docs=[["registration_certificate",fd.get("rc_file"),v("rc_valid_until")],["insurance",fd.get("insurance_file"),v("insurance_valid_until")],["pollution_certificate",fd.get("puc_file"),v("puc_valid_until")],["permit",fd.get("permit_file"),v("permit_valid_until")]] as const;
 const requiredDocs=docs.slice(0,3);
 if(images.length>8||images.some(f=>!["image/jpeg","image/png","image/webp","image/avif"].includes(f.type)||f.size>10*1024*1024))redirect("/owner/vehicles/new?error=files");
 if(requiredDocs.some(([,f])=>!(f instanceof File)||f.size===0||f.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(f.type))||docs.slice(3).some(([,f])=>f instanceof File&&f.size>0&&(f.size>10*1024*1024||!["application/pdf","image/jpeg","image/png"].includes(f.type))))redirect("/owner/vehicles/new?error=documents");
 const today=new Date().toISOString().slice(0,10);if(!v("insurance_valid_until")||v("insurance_valid_until")<today||!v("puc_valid_until")||v("puc_valid_until")<today||(fd.get("permit_file") instanceof File&&(fd.get("permit_file") as File).size>0&&(!v("permit_valid_until")||v("permit_valid_until")<today)))redirect("/owner/vehicles/new?error=expiry");
 const business=await s.from("owner_businesses").select("id,verification_status").eq("owner_user_id",userId).maybeSingle();
 if(!business.data||business.data.verification_status!=="verified")redirect("/owner?error=vehicle-verification");
 if(title.length<5||!brand||!model||!categoryId||!locationId||!Number.isFinite(rent)||rent<0||!Number.isFinite(deposit)||deposit<0||!["petrol","electric","hybrid"].includes(fuel)|| (transmission&&!["automatic","manual"].includes(transmission)))redirect("/owner/vehicles/new?error=details");
 const [{data:cat},{data:loc}]=await Promise.all([s.from("vehicle_categories").select("id").eq("id",categoryId).eq("is_active",true).maybeSingle(),s.from("locations").select("id").eq("id",locationId).eq("is_active",true).maybeSingle()]);
 if(!cat||!loc)redirect("/owner/vehicles/new?error=selection");
 const slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,75)+"-"+crypto.randomUUID().slice(0,8);
 const {data:vehicle,error}=await s.from("vehicles").insert({
  owner_business_id:business.data.id,category_id:categoryId,location_id:locationId,title,slug,brand,model,
  variant:v("variant")||null,manufacture_year:v("manufacture_year")?Number(v("manufacture_year")):null,
  registration_number:v("registration_number")||null,engine_cc:v("engine_cc")?Number(v("engine_cc")):null,
  fuel_type:fuel,transmission,colour:v("colour")||null,battery_range_km:v("battery_range_km")?Number(v("battery_range_km")):null,
  rent_hour:v("rent_hour")?Number(v("rent_hour")):null,rent_six_hours:v("rent_six_hours")?Number(v("rent_six_hours")):null,
  rent_day:rent,rent_week:v("rent_week")?Number(v("rent_week")):null,rent_month:v("rent_month")?Number(v("rent_month")):null,
  security_deposit:deposit,included_km_per_day:v("included_km_per_day")?Number(v("included_km_per_day")):null,
  extra_km_charge:v("extra_km_charge")?Number(v("extra_km_charge")):null,pickup_address:v("pickup_address"),
  delivery_available:fd.get("delivery_available")==="on",delivery_fee:Number(v("delivery_fee")||0),
  helmet_count:Number(v("helmet_count")||0),description:v("description")||null,rules:v("rules")||null,
  listing_status:"pending_review",verification_status:"pending",availability_status:"available"
 }).select("id").single();
 if(error||!vehicle)redirect("/owner/vehicles/new?error=save");
 let uploaded=0;
 for(const file of images){
  const ext=file.type==="image/jpeg"?"jpg":file.type.split("/")[1];const path=userId+"/"+vehicle.id+"/"+crypto.randomUUID()+"."+ext;
  const up=await s.storage.from("vehicle-media").upload(path,file,{contentType:file.type,upsert:false});if(up.error)continue;
  const ins=await s.from("vehicle_media").insert({vehicle_id:vehicle.id,storage_path:path,alt_text:title,is_cover:uploaded===0,sort_order:uploaded});
  if(ins.error){await s.storage.from("vehicle-media").remove([path]);continue;}uploaded++;
 }
 let requiredDocumentsUploaded=0;
 for(const [type,raw,validUntil] of docs){
  if(!(raw instanceof File)||raw.size===0)continue;
  const ext=raw.type==="application/pdf"?"pdf":raw.type==="image/jpeg"?"jpg":"png";const path=userId+"/"+vehicle.id+"/"+type+"-"+crypto.randomUUID()+"."+ext;
  const up=await s.storage.from("vehicle-documents").upload(path,raw,{contentType:raw.type,upsert:false});if(up.error)continue;
  const ins=await s.from("vehicle_documents").insert({vehicle_id:vehicle.id,document_type:type,storage_path:path,verification_status:"pending",valid_until:validUntil||null});
  if(ins.error)await s.storage.from("vehicle-documents").remove([path]);else if(type!=="permit")requiredDocumentsUploaded++;
 }
 if(requiredDocumentsUploaded!==3)redirect("/owner/vehicles/new?error=document-upload");
 revalidatePath("/owner");revalidatePath("/owner/vehicles");revalidatePath("/admin/vehicles");
 redirect("/owner?vehicleSubmitted=1");
}
export async function updateVehicleAvailabilityAction(fd:FormData){
 const {s,userId}=await signedIn();const id=val(fd,"vehicle_id");const status=val(fd,"availability_status");
 if(!["available","unavailable","maintenance"].includes(status))redirect("/owner?error=vehicle-status");
 const {data:b}=await s.from("owner_businesses").select("id").eq("owner_user_id",userId).maybeSingle();if(!b)redirect("/owner");
 const {error}=await s.from("vehicles").update({availability_status:status,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_business_id",b.id);
 if(error)redirect("/owner?error=vehicle-status");revalidatePath("/owner");revalidatePath("/vehicles");redirect("/owner?vehicleUpdated=1");
}
export async function reviewVehicleBookingAction(fd:FormData){
 const {s}=await signedIn();const id=val(fd,"booking_id");const decision=val(fd,"decision");const note=val(fd,"owner_note");
 if(!["accept","reject"].includes(decision))redirect("/owner/vehicles/bookings?error=decision");
 const {error}=await s.rpc("partner_review_vehicle_booking",{p_booking_id:id,p_decision:decision,p_note:note||null});
 if(error)redirect("/owner/vehicles/bookings?error=update");revalidatePath("/owner/vehicles/bookings");revalidatePath("/account");redirect("/owner/vehicles/bookings?updated=1");
}

function parseIndiaDateTime(value:string){return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)?new Date(value+":00+05:30"):new Date(value);}
export async function createVehicleBlockAction(fd:FormData){
 const {s,userId}=await signedIn();const vehicleId=val(fd,"vehicle_id");const start=val(fd,"starts_at");const end=val(fd,"ends_at");const type=val(fd,"availability_type");const note=val(fd,"note");
 const a=parseIndiaDateTime(start),b=parseIndiaDateTime(end);if(!vehicleId||!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||b<=a||!["blocked","maintenance","partner_hold"].includes(type))redirect("/owner/vehicles/availability?error=details");
 const {data:business}=await s.from("owner_businesses").select("id").eq("owner_user_id",userId).maybeSingle();if(!business)redirect("/owner");
 const {data:vehicle}=await s.from("vehicles").select("id").eq("id",vehicleId).eq("owner_business_id",business.id).maybeSingle();if(!vehicle)redirect("/owner/vehicles/availability?error=vehicle");
 const {error}=await s.from("vehicle_availability").insert({vehicle_id:vehicleId,starts_at:a.toISOString(),ends_at:b.toISOString(),availability_type:type,note:note||null,created_by:userId});
 if(error)redirect("/owner/vehicles/availability?error=save");revalidatePath("/owner/vehicles/availability");redirect("/owner/vehicles/availability?updated=1");
}
export async function deleteVehicleBlockAction(fd:FormData){
 const {s,userId}=await signedIn();const id=val(fd,"block_id");const {data:b}=await s.from("owner_businesses").select("id").eq("owner_user_id",userId).maybeSingle();if(!b)redirect("/owner");
 const {data:vehicles}=await s.from("vehicles").select("id").eq("owner_business_id",b.id);const ids=(vehicles??[]).map(x=>x.id);
 const {error}=await s.from("vehicle_availability").delete().eq("id",id).in("vehicle_id",ids);if(error)redirect("/owner/vehicles/availability?error=delete");revalidatePath("/owner/vehicles/availability");redirect("/owner/vehicles/availability?updated=1");
}

export async function recordVehicleInspectionAction(fd:FormData){
 const {s}=await signedIn();const bookingId=val(fd,"booking_id");const type=val(fd,"inspection_type");const odo=Number(val(fd,"odometer_km"));const fuel=val(fd,"fuel_level_percent");const battery=val(fd,"battery_level_percent");const notes=val(fd,"condition_notes");
 if(!bookingId||!["pickup","return"].includes(type)||!Number.isInteger(odo)||odo<0)redirect("/owner/vehicles/bookings?error=inspection");
 const {error}=await s.rpc("partner_submit_vehicle_inspection",{p_booking_id:bookingId,p_type:type,p_odometer:odo,p_fuel:fuel?Number(fuel):null,p_battery:battery?Number(battery):null,p_notes:notes||null,p_accessories:[],p_photos:[]});
 if(error)redirect("/owner/vehicles/bookings?error=inspection");revalidatePath("/owner/vehicles/bookings");revalidatePath("/account");redirect("/owner/vehicles/bookings?updated=inspection");
}


export async function createPropertyUnitAction(fd:FormData){
 const {s}=await signedIn();const back=val(fd,"return_path");const destination=back.startsWith("/owner/properties/")?back:"/owner";const propertyId=val(fd,"property_id"),code=val(fd,"unit_code"),name=val(fd,"unit_name"),type=val(fd,"unit_type"),floor=val(fd,"floor_number"),capacity=Number(val(fd,"capacity")||1),rent=val(fd,"rent_amount"),period=val(fd,"rent_period")||"month",deposit=Number(val(fd,"security_deposit")||0),notes=val(fd,"notes");
 if(!propertyId||code.length<1||name.length<2||!["entire_property","independent_flat","studio","room","pg_room","bed"].includes(type)||capacity<1||capacity>100||!["day","week","month","year"].includes(period)||deposit<0||(rent!==""&&(!Number.isFinite(Number(rent))||Number(rent)<0)))redirect("/owner?error=unit-details");
 const {data:newUnit,error}=await s.rpc("create_property_unit",{p_property_id:propertyId,p_unit_code:code,p_unit_name:name,p_unit_type:type,p_floor_number:floor===""?null:Number(floor),p_capacity:capacity,p_rent_amount:rent===""?null:Number(rent),p_rent_period:period,p_security_deposit:deposit,p_notes:notes||null});
 if(error||!newUnit)redirect("/owner?error=unit-create");const parent=val(fd,"parent_unit_id");if(type==="bed"&&parent){const {error:parentError}=await s.rpc("assign_property_unit_parent",{p_unit_id:newUnit,p_parent_unit_id:parent});if(parentError){await s.from("property_units").update({is_active:false}).eq("id",newUnit);redirect("/owner?error=unit-parent");}}revalidatePath("/owner");revalidatePath(destination);revalidatePath("/search");redirect(destination+"?unit=created");
}
export async function startPropertyUnitRentalAction(fd:FormData){
 const {s}=await signedIn();const back=val(fd,"return_path");const destination=back.startsWith("/owner/properties/")?back:"/owner";const id=val(fd,"unit_id"),tenant=val(fd,"tenant_name"),phone=val(fd,"tenant_phone"),start=val(fd,"start_date"),expected=val(fd,"expected_end_date")||null,notes=val(fd,"notes");
 if(!id||tenant.length<2||!/^\d{4}-\d{2}-\d{2}$/.test(start)||(expected&&expected<start))redirect("/owner?error=unit-rental-details");
 const {error}=await s.rpc("start_property_unit_rental",{p_unit_id:id,p_tenant_name:tenant,p_tenant_phone:phone||null,p_start_date:start,p_expected_end_date:expected,p_notes:notes||null});
 if(error)redirect(destination+"?error=unit-rental-start");revalidatePath("/owner");revalidatePath(destination);revalidatePath("/search");redirect(destination+"?rental=started");
}
export async function finishPropertyUnitRentalAction(fd:FormData){
 const {s}=await signedIn();const back=val(fd,"return_path");const destination=back.startsWith("/owner/properties/")?back:"/owner";const id=val(fd,"unit_id"),end=val(fd,"actual_end_date"),next=val(fd,"next_availability"),notes=val(fd,"notes");
 if(!id||!/^\d{4}-\d{2}-\d{2}$/.test(end)||!["available","unavailable","maintenance"].includes(next))redirect("/owner?error=unit-checkout-details");
 const {error}=await s.rpc("finish_property_unit_rental",{p_unit_id:id,p_actual_end_date:end,p_next_availability:next,p_notes:notes||null});
 if(error)redirect(destination+"?error=unit-checkout");revalidatePath("/owner");revalidatePath(destination);revalidatePath("/search");redirect(destination+"?rental=finished");
}

export async function reviewPropertyUnitBookingAction(fd:FormData){
 const {s}=await signedIn();const id=val(fd,"booking_id"),decision=val(fd,"decision"),note=val(fd,"owner_note");
 if(!id||!["confirm","reject"].includes(decision))redirect("/owner/unit-bookings?error=decision");
 const {error}=await s.rpc("review_property_unit_booking",{p_booking_id:id,p_decision:decision,p_owner_note:note||null});
 if(error)redirect("/owner/unit-bookings?error=update");
 revalidatePath("/owner/unit-bookings");revalidatePath("/account");revalidatePath("/search");redirect("/owner/unit-bookings?updated=1");
}
export async function cancelPropertyUnitBookingAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login");
 const id=val(fd,"booking_id");const {error}=await s.rpc("cancel_property_unit_booking",{p_booking_id:id});
 if(error)redirect("/account?error=booking-cancel");
 revalidatePath("/account");revalidatePath("/owner/unit-bookings");redirect("/account?booking=cancelled");
}

export async function updatePropertyUnitAction(fd:FormData){
 const {s}=await signedIn();const id=val(fd,"unit_id"),propertyId=val(fd,"property_id"),code=val(fd,"unit_code"),name=val(fd,"unit_name"),type=val(fd,"unit_type"),capacity=Number(val(fd,"capacity")),rent=val(fd,"rent_amount"),period=val(fd,"rent_period"),deposit=Number(val(fd,"security_deposit")||0),active=val(fd,"is_active")==="on";
 if(!id||!propertyId||!code||name.length<2||!["entire_property","independent_flat","studio","room","pg_room","bed"].includes(type)||!Number.isInteger(capacity)||capacity<1||capacity>100||!["day","week","month","year"].includes(period)||deposit<0||(rent!==""&&(!Number.isFinite(Number(rent))||Number(rent)<0)))redirect("/owner/properties/"+propertyId+"/units?error=unit-details");
 if(!active){
  const [{data:rental},{data:booking}]=await Promise.all([s.from("property_rental_periods").select("id").eq("unit_id",id).eq("status","active").maybeSingle(),s.from("property_unit_bookings").select("id").eq("unit_id",id).in("status",["pending","confirmed"]).limit(1).maybeSingle()]);
  if(rental||booking)redirect("/owner/properties/"+propertyId+"/units?error=unit-occupied");
 }
 const {error}=await s.from("property_units").update({unit_code:code.toUpperCase(),unit_name:name,unit_type:type,capacity,rent_amount:rent===""?null:Number(rent),rent_period:period,security_deposit:deposit,is_active:active,updated_at:new Date().toISOString()}).eq("id",id).eq("property_id",propertyId);
 if(error)redirect("/owner/properties/"+propertyId+"/units?error=unit-update");const parent=val(fd,"parent_unit_id");if(type==="bed"){const {error:parentError}=await s.rpc("assign_property_unit_parent",{p_unit_id:id,p_parent_unit_id:parent||null});if(parentError)redirect("/owner/properties/"+propertyId+"/units?error=unit-parent");}else if(parent){redirect("/owner/properties/"+propertyId+"/units?error=unit-parent");}
 revalidatePath("/owner/properties/"+propertyId+"/units");revalidatePath("/properties/[slug]","page");revalidatePath("/search");redirect("/owner/properties/"+propertyId+"/units?unit=updated");
}
