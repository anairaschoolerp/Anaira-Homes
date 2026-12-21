import {NextResponse} from "next/server";
import {Buffer} from "node:buffer";
import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";

export const runtime="nodejs";

export async function POST(req:Request){
 const user=await createClient();
 if(!user)return NextResponse.json({error:"Supabase unavailable"},{status:503});
 const {data:claims}=await user.auth.getClaims();
 if(!claims?.claims)return NextResponse.json({error:"Sign in required"},{status:401});

 const body=await req.json().catch(()=>null);
 const bookingId=body?.bookingId,orderId=body?.razorpay_order_id,paymentId=body?.razorpay_payment_id,signature=body?.razorpay_signature;
 if(![bookingId,orderId,paymentId,signature].every(x=>typeof x==="string"&&x.length>0))
  return NextResponse.json({error:"Invalid payment response"},{status:400});

 const keyId=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!keyId||!secret||!serviceKey||!url)
  return NextResponse.json({error:"Payment verification is not configured"},{status:503});

 const expected=createHmac("sha256",secret).update(orderId+"|"+paymentId).digest();
 let supplied:Buffer;
 try{supplied=Buffer.from(signature,"hex");}catch{return NextResponse.json({error:"Invalid signature"},{status:400});}
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))
  return NextResponse.json({error:"Payment signature verification failed"},{status:400});

 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:booking,error:bookingError}=await admin.from("property_unit_bookings")
  .select("id,customer_user_id,status,payment_status,total_amount,security_deposit")
  .eq("id",bookingId).maybeSingle();
 if(bookingError)return NextResponse.json({error:"Could not verify booking"},{status:500});
 if(!booking||booking.customer_user_id!==String(claims.claims.sub))
  return NextResponse.json({error:"Booking does not match this payment"},{status:409});

 const provider=await fetch("https://api.razorpay.com/v1/payments/"+encodeURIComponent(paymentId),{
  headers:{Authorization:"Basic "+Buffer.from(keyId+":"+secret).toString("base64")},
  cache:"no-store"
 });
 const payment=await provider.json().catch(()=>null);
 const expectedAmount=Math.round((Number(booking.total_amount)+Number(booking.security_deposit))*100);
 if(!provider.ok||payment?.order_id!==orderId||payment?.status!=="captured"||
    Number(payment?.amount)!==expectedAmount||payment?.currency!=="INR")
  return NextResponse.json({error:"Payment is not captured or amount does not match booking"},{status:409});

 const {error:finalizeError}=await admin.rpc("finalize_property_unit_booking_payment",{
  p_booking_id:bookingId,p_order_id:orderId,p_payment_id:paymentId,p_amount_paise:expectedAmount
 });
 if(finalizeError){
  const {data:latest}=await admin.from("property_unit_bookings").select("payment_status")
   .eq("id",bookingId).maybeSingle();
  if(latest?.payment_status==="paid")
   return NextResponse.json({success:true,bookingId});
  return NextResponse.json({error:"Payment was verified but booking reconciliation needs attention"},{status:409});
 }
 return NextResponse.json({success:true,bookingId});
}
