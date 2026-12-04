/* Share-preview image: several whole product photos side by side, sized to exactly fit them
   (no white bands, nothing cropped or blurred). */
const sharp=require('sharp');
const OK='https://guejjcyzbmagriskgmop.supabase.co/storage/v1/object/public/';
const W=1200,H=630,GAP=8;
const SB='https://guejjcyzbmagriskgmop.supabase.co',KEY='sb_publishable_5uNlCWo0ZoGVNAyEwZ1jTw_-BDU2gVi';
/* ?home=1 -> newest products' first photos (for the homepage link preview) */
const homeUrls=async()=>{
 const d=await fetch(SB+'/rest/v1/products?select=product_variants(images,sort)&is_active=eq.true&order=created_at.desc&limit=12',{headers:{apikey:KEY}}).then(r=>r.json());
 return (Array.isArray(d)?d:[]).map(p=>((p.product_variants||[]).sort((a,b)=>a.sort-b.sort)[0]||{}).images).map(i=>i&&i[0]).filter(Boolean).slice(0,4);
};
module.exports=async(req,res)=>{
 let urls=String(req.query.u||'').split('|').filter(Boolean).slice(0,4),trusted=false;
 if(req.query.home){try{urls=await homeUrls()}catch(x){}}
 /* ?logo=1 -> the shop logo saved in site settings (for the homepage link preview) */
 if(req.query.logo){try{const d=await fetch(SB+'/rest/v1/settings?select=value&key=eq.logo&limit=1',{headers:{apikey:KEY}}).then(r=>r.json());const l=d&&d[0]&&d[0].value;if(typeof l==='string'&&/^https:\/\//.test(l)){urls=[l];trusted=true}}catch(x){}}
 if(!urls.length||(!trusted&&!urls.every(x=>x.startsWith(OK)))){res.statusCode=400;return res.end('bad url')}
 try{
  if(trusted){
   /* logo: full-size 1200x630 card (the size WhatsApp/Facebook need). Blurred copy fills the
      background, the whole logo sits sharp in the middle - nothing cropped. */
   const r0=await fetch(urls[0]);if(!r0.ok)throw new Error('fetch '+r0.status);
   const buf=Buffer.from(await r0.arrayBuffer());
   const bg=await sharp(buf).rotate().flatten({background:'#ffffff'}).resize(W,H,{fit:'cover'}).blur(40).toBuffer();
   const fg=await sharp(buf).rotate().resize(1100,540,{fit:'inside'}).sharpen().toBuffer();
   const out=await sharp(bg).composite([{input:fg,gravity:'centre'}]).flatten({background:'#ffffff'}).jpeg({quality:90,chromaSubsampling:'4:4:4'}).toBuffer();
   res.setHeader('Content-Type','image/jpeg');
   res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');
   return res.end(out);
  }
  const imgs=await Promise.all(urls.map(async u=>{
   const r=await fetch(u);if(!r.ok)throw new Error('fetch '+r.status);
   const {data,info}=await sharp(Buffer.from(await r.arrayBuffer())).rotate().toBuffer({resolveWithObject:true});
   return {data,r:info.width/info.height};
  }));
  /* choose how many photos give the biggest filled area */
  let best=null;
  for(let n=1;n<=imgs.length;n++){
   const sum=imgs.slice(0,n).reduce((a,x)=>a+x.r,0);
   const h=Math.min(H,(W-GAP*(n-1))/sum),w=h*sum+GAP*(n-1),area=w*h;
   if(!best||area>best.area)best={n,h:Math.floor(h),area};
  }
  const use=imgs.slice(0,best.n),widths=use.map(x=>Math.round(best.h*x.r));
  const total=widths.reduce((a,b)=>a+b,0)+GAP*(use.length-1);
  let x=0;const top=0;
  const layers=[];
  for(let i=0;i<use.length;i++){
   layers.push({input:await sharp(use[i].data).resize(widths[i],best.h,{fit:'fill'}).toBuffer(),left:x,top});
   x+=widths[i]+GAP;
  }
  const out=await sharp({create:{width:total,height:best.h,channels:3,background:'#ffffff'}}).composite(layers).jpeg({quality:88}).toBuffer();
  res.setHeader('Content-Type','image/jpeg');
  res.setHeader('Cache-Control',(req.query.home||req.query.logo)?'public, s-maxage=3600, stale-while-revalidate=86400':'public, s-maxage=31536000, immutable');
  res.end(out);
 }catch(e){
  res.statusCode=302;res.setHeader('Location',urls[0]);res.end();
 }
};
