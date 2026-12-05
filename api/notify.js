/* New-order notification. Supabase Database Webhook (orders INSERT) calls this; it pushes to the admin phone(s).
   Vercel env needed: SUPABASE_SERVICE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, NOTIFY_SECRET (optional: VAPID_SUBJECT) */
const webpush=require('web-push');
const SBH='https://guejjcyzbmagriskgmop.supabase.co',KEY=process.env.SUPABASE_SERVICE_KEY;
const H={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};
const tk=n=>'৳'+Number(n||0).toLocaleString('en-US');
module.exports=async(req,res)=>{
  /* open the address /api/notify in a browser: shows which settings are in place (no secrets) */
  if(req.method==='GET'){
    const out={service_key:!!KEY,vapid_public:!!process.env.VAPID_PUBLIC_KEY,vapid_private:!!process.env.VAPID_PRIVATE_KEY,notify_secret:!!process.env.NOTIFY_SECRET,subject:/^(mailto:|https:)/.test(process.env.VAPID_SUBJECT||'')};
    try{const r=await fetch(SBH+'/rest/v1/push_subs?select=endpoint',{headers:H});const j=await r.json();out.saved_phones=Array.isArray(j)?j.length:('error: '+JSON.stringify(j).slice(0,160))}catch(e){out.saved_phones='error: '+e.message}
    return res.status(200).json(out);
  }
  if(req.method!=='POST')return res.status(405).json({error:'POST only'});
  const body=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
  let ok=!!process.env.NOTIFY_SECRET&&req.headers['x-notify-secret']===process.env.NOTIFY_SECRET;
  /* the admin app's "test" button: allowed only for a logged-in Supabase user */
  if(!ok&&body.test&&/^Bearer\s+/.test(req.headers.authorization||'')){
    try{const r=await fetch(SBH+'/auth/v1/user',{headers:{apikey:KEY,Authorization:req.headers.authorization}});ok=r.ok}catch(e){}
  }
  if(!ok)return res.status(401).json({error:'not allowed'});
  if(!KEY||!process.env.VAPID_PUBLIC_KEY||!process.env.VAPID_PRIVATE_KEY)return res.status(500).json({error:'missing env'});
  webpush.setVapidDetails(process.env.VAPID_SUBJECT||'mailto:admin@brosha-s-closet.vercel.app',process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
  const rec=body.test?{order_no:'টেস্ট',customer_name:'টেস্ট নোটিফিকেশন',total:0}:(body.record||{});
  if(!body.test&&body.type&&body.type!=='INSERT')return res.status(200).json({skipped:true});
  let subs=[],icon;
  try{subs=await fetch(SBH+'/rest/v1/push_subs?select=*',{headers:H}).then(r=>r.json());if(!Array.isArray(subs))subs=[]}catch(e){}
  try{const s=await fetch(SBH+'/rest/v1/settings?select=value&key=eq.logo',{headers:H}).then(r=>r.json());icon=s&&s[0]&&s[0].value}catch(e){}
  const payload=JSON.stringify({
    title:body.test?'✅ নোটিফিকেশন ঠিক আছে':'🛍️ নতুন অর্ডার BC-'+rec.order_no,
    body:body.test?'নতুন অর্ডার এলে এভাবেই জানতে পারবেন।':`${rec.customer_name||'গ্রাহক'} • মোট ${tk(rec.total)}${rec.payment_method?' • '+rec.payment_method:''}`,
    url:'/#admin',tag:'order-'+(rec.order_no||Date.now()),icon});
  let sent=0,gone=0;const errors=[];
  await Promise.all(subs.map(async s=>{
    try{await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},payload,{TTL:86400,urgency:'high'});sent++}
    catch(e){if(e.statusCode===404||e.statusCode===410){gone++;await fetch(SBH+'/rest/v1/push_subs?endpoint=eq.'+encodeURIComponent(s.endpoint),{method:'DELETE',headers:H}).catch(()=>{})}else{errors.push({status:e.statusCode,msg:String(e.body||e.message).slice(0,140)});console.error('PUSH_ERR',e.statusCode,String(e.body||e.message).slice(0,200))}}
  }));
  res.status(200).json({subscribers:subs.length,sent,removed:gone,errors:errors.slice(0,3)});
};
