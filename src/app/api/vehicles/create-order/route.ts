import {NextResponse} from "next/server";
import {Buffer} from "node:buffer";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function POST(req:Request){
 const userClient=await createClient();if(!userClient)return NextResponse.json({error:"Supabase is not configured"},{status:503});
 const {data:claims}=await userClient.auth.getClaims();if(!claims?.claims)return NextResponse.json({error:"Sign in required"},{status:401});
 const {bookingId}=await req.json().catch(()=>({bookingId:null}));if(typeof bookingId!=="string")return NextResponse.json({error:"Booking ID required"},{status:400});
 const {data:b,error}=await userClient.from("vehicle_bookings").select("id,booking_reference,total_amount,status,payment_status").eq("id",bookingId).eq("customer_user_id",String(claims.claims.sub)).maybeSingle();
 if(error||!b||b.status!=="payment_pending"||b.payment_status!=="unpaid")return NextResponse.json({error:"Booking is not ready for payment"},{status:409});
 const keyId=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!keyId||!secret||!serviceKey||!url)return NextResponse.json({error:"Secure payment gateway is not configured yet. Contact ANAIRA HOMES support."},{status:503});
 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:existing}=await admin.from("vehicle_booking_payments").select("provider_order_id,status").eq("booking_id",b.id).eq("payment_type","rental").in("status",["created","authorized"]).maybeSingle();
 if(existing?.provider_order_id)return NextResponse.json({keyId,orderId:existing.provider_order_id,amount:Math.round(Number(b.total_amount)*100),currency:"INR",bookingReference:b.booking_reference});
 const response=await fetch("https://api.razorpay.com/v1/orders",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(keyId+":"+secret).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify({amount:Math.round(Number(b.total_amount)*100),currency:"INR",receipt:b.booking_reference,notes:{booking_id:b.id}}),cache:"no-store"});
 const order=await response.json();if(!response.ok||!order.id)return NextResponse.json({error:"Payment order could not be created"},{status:502});
 const {error:insertError}=await admin.from("vehicle_booking_payments").insert({booking_id:b.id,provider:"razorpay",provider_order_id:order.id,amount:Number(b.total_amount),currency:"INR",payment_type:"rental",status:"created",provider_payload:{receipt:b.booking_reference}});
 if(insertError)return NextResponse.json({error:"Could not record payment order"},{status:500});
 return NextResponse.json({keyId,orderId:order.id,amount:order.amount,currency:order.currency,bookingReference:b.booking_reference});
}
