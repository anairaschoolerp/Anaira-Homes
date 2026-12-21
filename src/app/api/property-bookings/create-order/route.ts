import {NextResponse} from "next/server";
import {Buffer} from "node:buffer";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";

export const runtime="nodejs";

export async function POST(req:Request){
 const user=await createClient();
 if(!user)return NextResponse.json({error:"Supabase unavailable"},{status:503});
 const {data:claims}=await user.auth.getClaims();
 if(!claims?.claims)return NextResponse.json({error:"Sign in required"},{status:401});

 const body=await req.json().catch(()=>null);
 if(typeof body?.bookingId!=="string"||!body.bookingId)
  return NextResponse.json({error:"Booking ID required"},{status:400});

 const {data:booking,error:bookingError}=await user.from("property_unit_bookings")
  .select("id,customer_user_id,status,payment_status,total_amount,security_deposit")
  .eq("id",body.bookingId).eq("customer_user_id",String(claims.claims.sub)).maybeSingle();
 if(bookingError)return NextResponse.json({error:"Could not load booking"},{status:500});
 if(!booking||booking.status!=="confirmed"||booking.payment_status!=="unpaid")
  return NextResponse.json({error:"Booking is not ready for payment"},{status:409});

 const keyId=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!keyId||!secret||!serviceKey||!url)
  return NextResponse.json({error:"Secure payment gateway is not configured. Contact ANAIRA HOMES support."},{status:503});

 const amount=Math.round((Number(booking.total_amount)+Number(booking.security_deposit))*100);
 if(!Number.isSafeInteger(amount)||amount<=0)
  return NextResponse.json({error:"Invalid payment amount"},{status:400});

 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:existing,error:existingError}=await admin.from("property_unit_booking_payments")
  .select("provider_order_id,status,amount").eq("booking_id",booking.id).eq("status","created").maybeSingle();
 if(existingError)return NextResponse.json({error:"Could not check existing payment order"},{status:500});
 if(existing?.provider_order_id)
  return NextResponse.json({keyId,orderId:existing.provider_order_id,amount,currency:"INR"});

 const response=await fetch("https://api.razorpay.com/v1/orders",{
  method:"POST",
  headers:{Authorization:"Basic "+Buffer.from(keyId+":"+secret).toString("base64"),"Content-Type":"application/json"},
  body:JSON.stringify({amount,currency:"INR",receipt:"AH-"+booking.id.slice(0,24),notes:{property_unit_booking_id:booking.id}}),
  cache:"no-store"
 });
 const order=await response.json().catch(()=>null);
 if(!response.ok||!order?.id)
  return NextResponse.json({error:"Payment order could not be created"},{status:502});

 const {error:insertError}=await admin.from("property_unit_booking_payments").insert({
  booking_id:booking.id,provider:"razorpay",provider_order_id:order.id,
  amount:amount/100,currency:"INR",status:"created",
  provider_payload:{receipt:"AH-"+booking.id.slice(0,24)}
 });
 if(insertError){
  // A parallel checkout request may have won the unique active-order constraint.
  const {data:winner}=await admin.from("property_unit_booking_payments")
   .select("provider_order_id,status").eq("booking_id",booking.id).eq("status","created").maybeSingle();
  if(winner?.provider_order_id)
   return NextResponse.json({keyId,orderId:winner.provider_order_id,amount,currency:"INR"});
  return NextResponse.json({error:"Could not record payment order"},{status:500});
 }
 return NextResponse.json({keyId,orderId:order.id,amount:order.amount,currency:order.currency});
}
