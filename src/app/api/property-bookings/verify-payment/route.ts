import {NextResponse} from "next/server";
import {Buffer} from "node:buffer";
import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function POST(req:Request){
 const user=await createClient();if(!user)return NextResponse.json({error:"Supabase unavailable"},{status:503});
 const {data:c}=await user.auth.getClaims();if(!c?.claims)return NextResponse.json({error:"Sign in required"},{status:401});
 const body=await req.json().catch(()=>null);const bookingId=body?.bookingId,orderId=body?.razorpay_order_id,paymentId=body?.razorpay_payment_id,signature=body?.razorpay_signature;
 if(![bookingId,orderId,paymentId,signature].every(x=>typeof x==="string"))return NextResponse.json({error:"Invalid payment response"},{status:400});
 const keyId=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!keyId||!secret||!serviceKey||!url)return NextResponse.json({error:"Payment verification is not configured"},{status:503});
 const expected=createHmac("sha256",secret).update(orderId+"|"+paymentId).digest();let supplied:Buffer;try{supplied=Buffer.from(signature,"hex");}catch{return NextResponse.json({error:"Invalid signature"},{status:400});}
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return NextResponse.json({error:"Payment signature verification failed"},{status:400});
 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:b}=await admin.from("property_unit_bookings").select("id,customer_user_id,status,payment_status,total_amount,security_deposit").eq("id",bookingId).maybeSingle();
 if(!b||b.customer_user_id!==String(c.claims.sub))return NextResponse.json({error:"Booking does not match this payment"},{status:409});
 if(b.payment_status==="paid")return NextResponse.json({success:true,bookingId});
 if(b.status!=="confirmed"||b.payment_status!=="unpaid")return NextResponse.json({error:"Booking is not awaiting payment"},{status:409});
 const provider=await fetch("https://api.razorpay.com/v1/payments/"+encodeURIComponent(paymentId),{headers:{Authorization:"Basic "+Buffer.from(keyId+":"+secret).toString("base64")},cache:"no-store"});
 const payment=await provider.json();const expectedAmount=Math.round((Number(b.total_amount)+Number(b.security_deposit))*100);
 if(!provider.ok||payment.order_id!==orderId||payment.status!=="captured"||Number(payment.amount)!==expectedAmount)return NextResponse.json({error:"Payment is not captured or amount does not match booking"},{status:409});
 const {data:p}=await admin.from("property_unit_booking_payments").select("id,status").eq("booking_id",bookingId).eq("provider_order_id",orderId).maybeSingle();
 if(!p||p.status!=="created")return NextResponse.json({error:"Payment order not found or already processed"},{status:409});
 const {error:pe}=await admin.from("property_unit_booking_payments").update({provider_payment_id:paymentId,status:"captured",provider_payload:{razorpay_payment_id:paymentId,razorpay_order_id:orderId,signature_verified:true},updated_at:new Date().toISOString()}).eq("id",p.id);
 if(pe)return NextResponse.json({error:"Could not record payment"},{status:500});
 const {error:be}=await admin.from("property_unit_bookings").update({payment_status:"paid",paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",bookingId).eq("payment_status","unpaid");
 if(be)return NextResponse.json({error:"Payment received; booking status is being reconciled"},{status:202});
 return NextResponse.json({success:true,bookingId});
}
