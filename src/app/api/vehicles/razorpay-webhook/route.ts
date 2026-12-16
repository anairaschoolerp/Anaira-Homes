import {NextResponse} from "next/server";
import {createHmac,timingSafeEqual} from "node:crypto";
import {Buffer} from "node:buffer";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
export const runtime="nodejs";
export async function POST(req:Request){
 const secret=process.env.RAZORPAY_WEBHOOK_SECRET,key=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!secret||!key||!url)return NextResponse.json({error:"Webhook is not configured"},{status:503});
 const raw=await req.text(),signature=req.headers.get("x-razorpay-signature")??"";
 const expected=createHmac("sha256",secret).update(raw).digest();let supplied:Buffer;try{supplied=Buffer.from(signature,"hex");}catch{return NextResponse.json({error:"Invalid signature"},{status:400});}
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return NextResponse.json({error:"Invalid webhook signature"},{status:400});
 const event=JSON.parse(raw);if(event.event!=="payment.captured")return NextResponse.json({received:true});
 const entity=event.payload?.payment?.entity;const orderId=entity?.order_id,paymentId=entity?.id,amount=Number(entity?.amount);
 if(!orderId||!paymentId||!Number.isFinite(amount))return NextResponse.json({error:"Invalid payment event"},{status:400});
 const admin=createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:record}=await admin.from("vehicle_booking_payments").select("id,booking_id,amount,status").eq("provider_order_id",orderId).maybeSingle();
 if(!record)return NextResponse.json({received:true,ignored:true});
 if(Math.round(Number(record.amount)*100)!==amount)return NextResponse.json({error:"Payment amount mismatch"},{status:409});
 if(record.status==="captured")return NextResponse.json({received:true,duplicate:true});
 const {error}=await admin.from("vehicle_booking_payments").update({provider_payment_id:paymentId,status:"captured",provider_payload:{webhook_event:"payment.captured",razorpay_payment_id:paymentId,razorpay_order_id:orderId}}).eq("id",record.id);
 if(error)return NextResponse.json({error:"Payment reconciliation failed"},{status:500});
 await admin.from("vehicle_bookings").update({status:"confirmed",payment_status:"paid",updated_at:new Date().toISOString()}).eq("id",record.booking_id).eq("status","payment_pending");
 return NextResponse.json({received:true});
}
