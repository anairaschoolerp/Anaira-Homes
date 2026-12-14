"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export async function resetPasswordAction(formData:FormData){const email=String(formData.get("email")??"").trim().toLowerCase();const supabase=await createClient();if(!supabase||!email)redirect("/forgot-password?error=1");const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${process.env.NEXT_PUBLIC_SITE_URL ?? "https://anaira-homes-manali.vercel.app"}/auth/callback?next=/reset-password`});redirect(error?"/forgot-password?error=1":"/forgot-password?sent=1");}

export async function updatePasswordAction(formData:FormData){
 const password=String(formData.get("password")??"");
 if(password.length<10) redirect("/reset-password?error=1");
 const supabase=await createClient();
 if(!supabase) redirect("/login?error=config");
 const {data}=await supabase.auth.getClaims();
 if(!data?.claims) redirect("/login");
 const {error}=await supabase.auth.updateUser({password});
 if(error) redirect("/reset-password?error=1");
 redirect("/login?message=password-updated");
}
