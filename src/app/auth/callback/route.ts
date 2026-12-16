import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const allowedTypes: EmailOtpType[] = ["signup","invite","magiclink","recovery","email_change","email"];

export async function GET(request: NextRequest) {
  const url=request.nextUrl;
  const code=url.searchParams.get("code");
  const tokenHash=url.searchParams.get("token_hash");
  const type=url.searchParams.get("type") as EmailOtpType|null;
  const next=url.searchParams.get("next")??"/account";
  const safeNext=next.startsWith("/")&&!next.startsWith("//")?next:"/account";
  const supabase=await createClient();
  if(supabase){
    if(code){
      const {error}=await supabase.auth.exchangeCodeForSession(code);
      if(!error)return NextResponse.redirect(new URL(safeNext,request.url));
    }
    if(tokenHash&&type&&allowedTypes.includes(type)){
      const {error}=await supabase.auth.verifyOtp({token_hash:tokenHash,type});
      if(!error)return NextResponse.redirect(new URL(safeNext,request.url));
    }
  }
  return NextResponse.redirect(new URL("/login?error=callback",request.url));
}
