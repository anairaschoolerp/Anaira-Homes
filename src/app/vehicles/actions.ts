"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {createClient} from "@/lib/supabase/server";
export async function requestVehicleBookingAction(fd:FormData){
 const s=await createClient();if(!s)redirect("/login?error=config");const {data:c}=await s.auth.getClaims();if(!c?.claims)redirect("/login?next=/vehicles");
 const id=String(fd.get("vehicle_id")??"");const pickup=String(fd.get("pickup_at")??"");const ret=String(fd.get("return_at")??"");const pl=String(fd.get("pickup_location")??"").trim();const rl=String(fd.get("return_location")??"").trim();const note=String(fd.get("customer_note")??"").trim();
 if(!id||!pickup||!ret||!pl||!rl)redirect("/vehicles?error=booking-details");
 const start=new Date(pickup),end=new Date(ret);if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start)redirect("/vehicles?error=booking-dates");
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
