/* Owner tool: /api/post?slug=<product-slug>  (or ?url=<full product link>)
   Shows ready-to-post 4:5 images + a caption with a Copy button, for a Facebook Photo post. */
const SB='https://guejjcyzbmagriskgmop.supabase.co',KEY='sb_publishable_5uNlCWo0ZoGVNAyEwZ1jTw_-BDU2gVi';
const e=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
module.exports=async(req,res)=>{
 const host=req.headers['x-forwarded-host']||req.headers.host,base='https://'+host;
 let slug=String(req.query.slug||'');
 if(!slug&&req.query.url){try{slug=decodeURIComponent(new URL(String(req.query.url)).pathname.split('/').filter(Boolean).pop()||'')}catch(x){}}
 slug=slug.slice(0,120);
 res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex');
 let p=null;
 try{
  const d=await fetch(`${SB}/rest/v1/products?select=name,description,price,old_price,product_variants(color,images,sizes,sort)&is_active=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`,{headers:{apikey:KEY}}).then(r=>r.json());
  p=Array.isArray(d)&&d[0];
 }catch(x){}
 if(!p)return res.end(`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;padding:20px"><h3>পণ্য পাওয়া যায়নি</h3><p>ঠিকানার শেষে পণ্যের slug দিন: <code>/api/post?slug=...</code> অথবা পুরো লিংক: <code>/api/post?url=...</code></p>`);
 const v=(p.product_variants||[]).sort((a,b)=>a.sort-b.sort);
 const imgs=v.flatMap(x=>(x.images||[]).slice(0,2)).slice(0,8);
 const colors=[...new Set(v.map(x=>x.color).filter(Boolean))].join(', ');
 const sizes=[...new Set(v.flatMap(x=>Object.entries(x.sizes||{}).filter(([,n])=>+n>0).map(([k])=>k)))].join(', ');
 const url=base+'/product/'+encodeURIComponent(slug);
 const cap=['💜 '+p.name,'দাম: ৳'+p.price+(p.old_price?' (আগে ৳'+p.old_price+')':''),colors?'রঙ: '+colors:'',sizes?'সাইজ: '+sizes:'','সারা বাংলাদেশে ডেলিভারি 🚚','অর্ডার করতে 👇',url].filter(Boolean).join('\n');
 res.end(`<!doctype html><html lang="bn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ফেসবুক পোস্ট</title>
<style>body{font-family:system-ui,"Noto Sans Bengali",sans-serif;margin:0;padding:14px;background:#f5f5f5;color:#222}h2{font-size:18px;margin:0 0 10px}.c{background:#fff;border-radius:12px;padding:12px;margin-bottom:12px}textarea{width:100%;height:190px;font:inherit;border:1px solid #ccc;border-radius:8px;padding:8px;box-sizing:border-box}button{background:#1877f2;color:#fff;border:0;border-radius:8px;padding:12px 16px;font-size:16px;width:100%;margin-top:8px}img{width:100%;display:block;border:1px solid #ddd;border-radius:8px}small{color:#666}</style>
<h2>${e(p.name)}</h2>
<div class="c"><b>১. ক্যাপশন</b><textarea id="t" readonly>${e(cap)}</textarea><button onclick="cp()">ক্যাপশন কপি করুন</button><small id="m"></small></div>
<div class="c"><b>২. ছবি (চেপে ধরে "Download image" দিন)</b><br><small>ফেসবুকে Photo থেকে এই ছবিগুলো বেছে নিন। ছবি বড় ও পুরো দেখাবে।</small></div>
${imgs.map(u=>`<div class="c"><img src="/api/postimg?u=${encodeURIComponent(u)}" alt=""></div>`).join('')||'<div class="c">এই পণ্যে ছবি নেই</div>'}
<script>function cp(){var t=document.getElementById('t');t.select();t.setSelectionRange(0,99999);var ok=false;try{ok=document.execCommand('copy')}catch(e){}if(!ok&&navigator.clipboard){navigator.clipboard.writeText(t.value);ok=true}document.getElementById('m').textContent=ok?' কপি হয়েছে ✓':' কপি হয়নি, লেখাটা চেপে ধরে কপি করুন'}</script></html>`);
};
