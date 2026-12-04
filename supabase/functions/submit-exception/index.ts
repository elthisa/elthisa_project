import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(x:any,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const sha=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(b=>b.toString(16).padStart(2,"0")).join("");
serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
 const body=await req.json();const required=["participant_name","participant_email","division","exception_date","start_time","end_time","reason","mentor_name","mentor_email","participant_signature"];
 for(const k of required)if(!String(body[k]||"").trim())return json({error:`Field ${k} wajib diisi.`},400);
 const [sh,sm]=body.start_time.split(":").map(Number),[eh,em]=body.end_time.split(":").map(Number);
 const mins=Math.max(0,Math.min(eh*60+em,1020)-Math.max(sh*60+sm,480));const duration=mins/60;
 if(duration<=0)return json({error:"Rentang jam tidak mencakup waktu 08.00–17.00."},400);
 if(Math.abs(Number(body.duration_hours)-duration)>0.01)return json({error:"Durasi tidak valid."},400);
const url=Deno.env.get("SUPABASE_URL")!;
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db=createClient(url,key,{
 auth:{
  autoRefreshToken:false,
  persistSession:false
 }
});
 if(body.evidence_path&&!String(body.evidence_path).match(/^[a-zA-Z0-9._-]+$/))return json({error:"Nama file bukti tidak valid."},400);
 const {data:row,error}=await db.from("exception_requests").insert({...body,duration_hours:duration,status:"pending"}).select("*").single();
 if(error)return json({error:error.message},400);
 const token=crypto.randomUUID()+crypto.randomUUID();const {error:te}=await db.from("mentor_approval_tokens").insert({request_id:row.id,token_hash:await sha(token),expires_at:new Date(Date.now()+7*86400000).toISOString()});
 if(te){await db.from("exception_requests").delete().eq("id",row.id);return json({error:te.message},500)}
 
const site=Deno.env.get("SITE_URL");
const resend=Deno.env.get("RESEND_API_KEY");
const from=Deno.env.get("EMAIL_FROM");

// Jika konfigurasi email belum tersedia,
// pengajuan tetap dinyatakan berhasil disimpan.
if(!site||!resend||!from){
 return json({
  ok:true,
  id:row.id,
  email_sent:false,
  message:"Pengajuan berhasil disimpan. Email mentor belum dikirim karena konfigurasi email belum tersedia."
 });
}

const link=`${site}/?mentor_token=${token}`;

const mail=await fetch("https://api.resend.com/emails",{
 method:"POST",
 headers:{
  "Authorization":`Bearer ${resend}`,
  "Content-Type":"application/json"
 },
 body:JSON.stringify({
  from,
  to:[row.mentor_email],
  subject:"Permohonan Persetujuan Eksepsi Peserta Magang",
  html:`<p>Yth. ${row.mentor_name},</p>
  <p>${row.participant_name} mengajukan eksepsi pada ${row.exception_date}, pukul ${row.start_time}–${row.end_time}.</p>
  <p>Alasan: ${row.reason}</p>
  <p>Silakan periksa dan berikan persetujuan melalui tautan pribadi berikut (berlaku 7 hari):</p>
  <p><a href="${link}">Buka permohonan dan tanda tangani</a></p>
  <p>Jika bukan ditujukan kepada Anda, abaikan email ini.</p>`
 })
});

if(!mail.ok){
 return json({
  ok:true,
  id:row.id,
  email_sent:false,
  message:"Pengajuan berhasil disimpan, tetapi email mentor gagal dikirim."
 });
}

return json({ok:true,id:row.id,email_sent:true});

 }catch(e){return json({error:String(e)},500)}
});