import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveWorkspace } from "@/lib/tenant/context";
export const dynamic = "force-dynamic";
export async function GET() {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, {status, headers: {"Cache-Control":"no-store"}});
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return reply({error:"Authentication unavailable"},503);
  try {
    const supabase = await createSupabaseServerClient();
    const {data:{user}} = await supabase.auth.getUser();
    if (!user) return reply({error:"Unauthorized"},401);
    const tenant = await resolveWorkspace();
    if (tenant.mode !== "member" || tenant.role !== "agency_owner" || tenant.active.slug !== "ai-autotech" || tenant.requiresLogin) return reply({error:"Forbidden"},403);
    const nodes = await Promise.all(["DELL","MAC"].map(async name => {
      const port = name === "DELL" ? 8789 : 8790;
      const token = process.env["AIOS_"+name+"_BRIDGE_TOKEN"];
      if (!token || token.length < 32) return {name,status:"unconfigured"};
      try {
        const response = await fetch("http://127.0.0.1:"+port+"/health", {headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store"});
        if (!response.ok) return {name,status:"unavailable"};
        const data = await response.json();
        const engines = Object.fromEntries(["jarvis","hermes","paperclip","ollama"].map(key => [key, ["healthy","cli-available","unavailable"].includes(data.engines?.[key]) ? data.engines[key] : "unavailable"]));
        return {name,status:"connected",engines};
      } catch { return {name,status:"unavailable"}; }
    }));
    return reply({nodes,executionEnabled:false});
  } catch { return reply({error:"Unavailable"},503); }
}
