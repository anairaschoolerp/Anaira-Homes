"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Script from "next/script";
type CheckoutResponse={razorpay_payment_id:string;razorpay_order_id:string;razorpay_signature:string};
type Options={key:string;amount:number;currency:string;name:string;description:string;order_id:string;prefill?:{name?:string;email?:string;contact?:string};handler:(response:CheckoutResponse)=>void;modal?:{ondismiss?:()=>void};theme?:{color:string}};
declare global{interface Window{Razorpay?:new(options:Options)=>{open:()=>void};}}
export default function VehiclePaymentButton({bookingId,bookingReference}:{bookingId:string;bookingReference:string}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");const router=useRouter();
 async function pay(){
  if(!ready||busy)return;setBusy(true);setError("");
  try{
   const orderResponse=await fetch("/api/vehicles/create-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bookingId})});
   const order=await orderResponse.json();if(!orderResponse.ok)throw new Error(order.error??"Could not start payment");
   if(!window.Razorpay)throw new Error("Payment window is still loading");
   const checkout=new window.Razorpay({key:order.keyId,amount:order.amount,currency:order.currency,name:"ANAIRA HOMES",description:"Vehicle rental · "+bookingReference,order_id:order.orderId,handler:async(response)=>{
    try{const verify=await fetch("/api/vehicles/verify-payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bookingId,...response})});const result=await verify.json();if(!verify.ok)throw new Error(result.error??"Payment verification pending");router.refresh();}
    catch(e){setError(e instanceof Error?e.message:"Payment verification failed");}
    finally{setBusy(false);}
   },modal:{ondismiss:()=>setBusy(false)},theme:{color:"#173d31"}});
   checkout.open();
  }catch(e){setError(e instanceof Error?e.message:"Unable to start payment");setBusy(false);}
 }
 return <div className="vehicle-payment-action"><Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onReady={()=>setReady(true)}/><button type="button" onClick={pay} disabled={!ready||busy} className="pay-now-button">{busy?"Opening secure checkout…":ready?"Pay securely with Razorpay":"Loading secure checkout…"}</button>{error&&<small role="alert">{error}</small>}</div>;
}
