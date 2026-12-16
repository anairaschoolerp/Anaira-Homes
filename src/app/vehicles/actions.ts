"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
function parseIndiaDateTime(value:string){return /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/.test(value)?new Date(value+":00+05:30"):new Date(value);}\nexport async function requestVehicleBookingAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login?error=config");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login?next=/vehicles");
 const id=String(fd.get("vehicle_id")??"");const pickup=String(fd.get("pickup_at")??"");const ret=String(fd.get("return_at")??"");const pl=String(fd.get("pickup_location")??"").trim();const rl=String(fd.get("return_location")??"").trim();const note=String(fd.get("customer_note")??"").trim();
 if(!id||!pickup||!ret||!pl||!rl)redirect("/vehicles?error=booking-details");
 const start=parseIndiaDateTime(pickup),end=parseIndiaDateTime(ret);if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start)redirect("/vehicles?error=booking-dates");
 const {data,error}=await s.rpc("request_vehicle_booking",{p_vehicle_id:id,p_pickup_at:start.toISOString(),p_return_at:end.toISOString(),p_pickup_location:pl,p_return_location:rl,p_customer_note:note||null,p_delivery_requested:fd.get("delivery_requested")==="on"});
 if(error||!data?.length)redirect("/vehicles?error=booking-unavailable");
 revalidatePath("/account");redirect("/account?vehicleBooking=requested");
}

export async function acknowledgeVehicleInspectionAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login?next=/account");
 const id=String(fd.get("inspection_id")??"");if(!id)redirect("/account?error=inspection");
 const {error}=await s.rpc("customer_ack_vehicle_inspection",{p_inspection_id:id});if(error)redirect("/account?error=inspection");
 revalidatePath("/account");redirect("/account?inspection=acknowledged");
}

export async function cancelVehicleBookingAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login?next=/account");
 const id=String(fd.get("booking_id")??"");const reason=String(fd.get("reason")??"").trim();
 const {error}=await s.rpc("customer_cancel_vehicle_booking",{p_booking_id:id,p_reason:reason||"Customer cancelled"});
 if(error)redirect("/account?error=cancel-booking");revalidatePath("/account");redirect("/account?vehicleBooking=cancelled");
}

export async function reportVehicleDamageAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login?next=/account");
 const bookingId=String(fd.get("booking_id")??""),description=String(fd.get("description")??"").trim(),charge=String(fd.get("estimated_charge")??"").trim();
 if(!bookingId||description.length<10||description.length>2000)redirect("/account?error=damage-report");
 const amount=charge?Number(charge):null;if(amount!==null&&(!Number.isFinite(amount)||amount<0))redirect("/account?error=damage-report");
 const {error}=await s.from("vehicle_damage_reports").insert({booking_id:bookingId,reported_by:String(c.claims.sub),description,estimated_charge:amount,evidence:[]});
 if(error)redirect("/account?error=damage-report");revalidatePath("/account");redirect("/account?damage=reported");
}
