"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: FormDataEntryValue | null, fallback: string) {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"), "/account");
  if (!email || !password) redirect(next === "/admin" ? "/admin/login?error=missing" : "/login?error=missing");
  const supabase = await createClient();
  if (!supabase) redirect(next === "/admin" ? "/admin/login?error=config" : "/login?error=config");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(next === "/admin" ? "/admin/login?error=invalid" : "/login?error=invalid");
  redirect(next);
}

export async function signUpAction(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email || password.length < 10) redirect("/signup?error=invalid");
  const supabase = await createClient();
  if (!supabase) redirect("/signup?error=config");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://anaira-homes-manali.vercel.app"}/auth/callback?next=/account` },
  });
  if (error) redirect("/signup?error=failed");
  if (data.session) redirect("/account");
  redirect("/login?message=confirm");
}

export async function signOutAction() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}
