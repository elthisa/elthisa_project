import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
serve(async req=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const caller=createClient(url,anon,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
 const {data:{user}}=await caller.auth.getUser();if(!user)return Response.json({error:"Unauthenticated"},{status:401});
 const db=createClient(url,service);const {data:p}=await db.from("profiles").select("role").eq("id",user.id).single();
 if(p?.role!=="admin")return Response.json({error:"Admin only"},{status:403});
 const {email,password}=await req.json();if(!email||!password||password.length<10)return Response.json({error:"Email/password tidak valid; password minimal 10 karakter."},{status:400});
 const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});if(error)return Response.json({error:error.message},{status:400});
 await db.from("profiles").upsert({id:data.user.id,email,role:"admin"});return Response.json({ok:true});
});