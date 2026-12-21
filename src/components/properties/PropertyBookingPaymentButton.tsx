"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Script from "next/script";
type PaymentResponse={razorpay_payment_id:string;razorpay_order_id:string;razorpay_signature:string};
type RazorpayOptions={key:string;amount:number;currency:string;name:string;description:string;order_id:string;handler:(response:PaymentResponse)=>void;modal?:{ondismiss?:()=>void};theme?:{color:string}};
export default function PropertyBookingPaymentButton({bookingId,amount}:{bookingId:string;amount:number}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");const router=useRouter();
 async function pay(){if(!ready||busy)return;setBusy(true);setError("");try{
  const response=await fetch("/api/property-bookings/create-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bookingId})});const order=await response.json();if(!response.ok)throw new Error(order.error??"Could not start payment");
  const RazorpayCtor=(window as unknown as {Razorpay?:new(options:RazorpayOptions)=>{open:()=>void}}).Razorpay;if(!RazorpayCtor)throw new Error("Payment window is still loading");
  const checkout=new RazorpayCtor({key:order.keyId,amount:order.amount,currency:order.currency,name:"ANAIRA HOMES",description:"Property booking · "+bookingId.slice(0,8),order_id:order.orderId,handler:async(result)=>{try{const verify=await fetch("/api/property-bookings/verify-payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bookingId,...result})});const data=await verify.json();if(!verify.ok)throw new Error(data.error??"Payment verification pending");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Payment verification failed");}finally{setBusy(false);}},modal:{ondismiss:()=>setBusy(false)},theme:{color:"#173d31"}});checkout.open();
 }catch(e){setError(e instanceof Error?e.message:"Unable to start payment");setBusy(false);}}
 return <div className="vehicle-payment-action"><Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onReady={()=>setReady(true)}/><button type="button" onClick={pay} disabled={!ready||busy} className="pay-now-button">{busy?"Opening secure checkout…":ready?"Pay booking + deposit securely":"Loading secure checkout…"}</button><small>Payable amount ₹{amount.toLocaleString("en-IN")}</small>{error&&<small role="alert">{error}</small>}</div>;
}
