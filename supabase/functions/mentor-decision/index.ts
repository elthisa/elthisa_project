import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(x:any,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const sha=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(b=>b.toString(16).padStart(2,"0")).join("");
serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
 const b=await req.json();if(!b.token)return json({error:"Token tidak tersedia."},400);
const db=createClient(
 Deno.env.get("SUPABASE_URL")!,
 Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
 {
  auth:{
   autoRefreshToken:false,
   persistSession:false
  }
 }
);
 const {data:t,error:te}=await db.from("mentor_approval_tokens").select("*").eq("token_hash",await sha(b.token)).is("used_at",null).gt("expires_at",new Date().toISOString()).single();
 if(te||!t)return json({error:"Tautan tidak valid, sudah digunakan, atau kedaluwarsa."},403);
 const {data:r,error:re}=await db.from("exception_requests").select("*").eq("id",t.request_id).single();if(re||!r)return json({error:"Pengajuan tidak ditemukan."},404);
 if(b.action==="details")return json({request:{participant_name:r.participant_name,division:r.division,exception_date:r.exception_date,start_time:r.start_time,end_time:r.end_time,duration_hours:r.duration_hours,reason:r.reason,mentor_email:r.mentor_email,status:r.status}});
 if(!["approved","rejected"].includes(b.action))return json({error:"Aksi tidak valid."},400);
 if(r.status!=="pending")return json({error:"Pengajuan sudah diproses."},409);
 if(b.action==="approved"&&(!b.signer_name?.trim()||!b.signer_title?.trim()||!b.signature?.startsWith("data:image/png;base64,")))return json({error:"Nama, jabatan, dan tanda tangan digital wajib diisi."},400);
 const {error:ue}=await db.from("exception_requests").update({status:b.action,signer_name:b.action==="approved"?b.signer_name:null,signer_title:b.action==="approved"?b.signer_title:null,mentor_signature:b.action==="approved"?b.signature:null,mentor_note:b.mentor_note||null,reviewed_at:new Date().toISOString()}).eq("id",r.id);
 if(ue)return json({error:ue.message},500);
 await db.from("mentor_approval_tokens").update({used_at:new Date().toISOString()}).eq("id",t.id);
 return json({ok:true});
 }catch(e){return json({error:String(e)},500)}
});