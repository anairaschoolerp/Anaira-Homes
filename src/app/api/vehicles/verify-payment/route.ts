import {NextResponse} from "next/server";
import {Buffer} from "node:buffer";
import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function POST(req:Request){
 const userClient=await createClient();if(!userClient)return NextResponse.json({error:"Supabase is not configured"},{status:503});
 const {data:claims}=await userClient.auth.getClaims();if(!claims?.claims)return NextResponse.json({error:"Sign in required"},{status:401});
 const body=await req.json().catch(()=>null);const bookingId=body?.bookingId,orderId=body?.razorpay_order_id,paymentId=body?.razorpay_payment_id,signature=body?.razorpay_signature;
 if(![bookingId,orderId,paymentId,signature].every(x=>typeof x==="string"))return NextResponse.json({error:"Invalid payment response"},{status:400});
 const keyId=process.env.RAZORPAY_KEY_ID,keySecret=process.env.RAZORPAY_KEY_SECRET,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!keyId||!keySecret||!serviceKey||!url)return NextResponse.json({error:"Payment verification is not configured"},{status:503});
 const expected=createHmac("sha256",keySecret).update(orderId+"|"+paymentId).digest();let supplied:Buffer;
 try{supplied=Buffer.from(signature,"hex");}catch{return NextResponse.json({error:"Invalid signature"},{status:400});}
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return NextResponse.json({error:"Payment signature verification failed"},{status:400});
 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:b}=await admin.from("vehicle_bookings").select("id,customer_user_id,status,payment_status,total_amount").eq("id",bookingId).maybeSingle();
 if(!b||b.customer_user_id!==String(claims.claims.sub))return NextResponse.json({error:"Booking does not match this payment"},{status:409});\n if(b.status==="confirmed"&&b.payment_status==="paid")return NextResponse.json({success:true,bookingId});\n if(b.status!=="payment_pending")return NextResponse.json({error:"Booking is not awaiting payment"},{status:409});
 const providerCheck=await fetch("https://api.razorpay.com/v1/payments/"+encodeURIComponent(paymentId),{headers:{Authorization:"Basic "+Buffer.from(keyId+":"+keySecret).toString("base64")},cache:"no-store"});
 const providerPayment=await providerCheck.json();if(!providerCheck.ok||providerPayment.order_id!==orderId||providerPayment.status!=="captured"||Number(providerPayment.amount)!==Math.round(Number(b.total_amount)*100))return NextResponse.json({error:"Payment is not captured or amount does not match the booking"},{status:409});
 const {data:p}=await admin.from("vehicle_booking_payments").select("id,amount,status").eq("booking_id",bookingId).eq("provider_order_id",orderId).maybeSingle();
 if(!p||Math.round(Number(p.amount)*100)<=0||p.status==="captured")return NextResponse.json({error:"Payment order not found or already processed"},{status:409});
 const {error:paymentError}=await admin.from("vehicle_booking_payments").update({provider_payment_id:paymentId,status:"captured",provider_payload:{razorpay_payment_id:paymentId,razorpay_order_id:orderId,signature_verified:true}}).eq("id",p.id);
 if(paymentError)return NextResponse.json({error:"Could not record payment"},{status:500});
 const {error:bookingError}=await admin.from("vehicle_bookings").update({status:"confirmed",payment_status:"paid",updated_at:new Date().toISOString()}).eq("id",bookingId).eq("status","payment_pending");
 if(bookingError)return NextResponse.json({error:"Payment received; booking confirmation is being reconciled"},{status:202});
 return NextResponse.json({success:true,bookingId});
}
