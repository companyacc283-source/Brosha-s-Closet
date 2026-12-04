/* Serves /product/<slug> (real page for Google + share previews) and /sitemap.xml */
const SB='https://guejjcyzbmagriskgmop.supabase.co',KEY='sb_publishable_5uNlCWo0ZoGVNAyEwZ1jTw_-BDU2gVi';
const e=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* fetch with a time limit and one retry, so one slow/failed request never sends the visitor to the home page */
const tf=async(url,opt,kind)=>{
 for(let i=0;i<2;i++){
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),5000);
  try{const r=await fetch(url,Object.assign({},opt,{signal:ac.signal}));clearTimeout(t);if(!r.ok)throw new Error('http '+r.status);return kind=='text'?await r.text():await r.json()}
  catch(x){clearTimeout(t);if(i)throw x}
 }
};
const api=q=>tf(SB+'/rest/v1/'+q,{headers:{apikey:KEY}});
/* Share-preview image: several whole photos side by side in 1200x630 (made by /api/og) */
const og=(a,base)=>a&&a.length?base+'/api/og?u='+encodeURIComponent(a.slice(0,4).join('|')):'';
module.exports=async(req,res)=>{
 const host=req.headers['x-forwarded-host']||req.headers.host,base='https://'+host;
 if(req.query.sitemap){
  let L=[];try{const d=await api('products?select=slug,created_at&is_active=eq.true&order=created_at.desc&limit=1000');if(Array.isArray(d))L=d}catch(x){}
  res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control','public, s-maxage=600');
  return res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base}/</loc></url>${L.map(p=>`<url><loc>${base}/product/${encodeURIComponent(p.slug)}</loc>${p.created_at?`<lastmod>${e(String(p.created_at).slice(0,10))}</lastmod>`:''}</url>`).join('')}</urlset>`);
 }
 const slug=String(req.query.slug||'').slice(0,120);let p=null,html='',dbOk=false;
 const[d,h]=await Promise.all([
  api(`products?select=name,description,price,old_price,product_variants(color,images,sizes,sort)&is_active=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`).then(x=>{dbOk=Array.isArray(x);return x},()=>null),
  tf(base+'/index.html',{},'text').catch(()=>'')
 ]);
 p=Array.isArray(d)&&d[0]||null;html=h||'';
 /* No page template: let the browser open the app on this product (never the home page) */
 if(!html.includes('</head>')){res.statusCode=302;res.setHeader('Location',base+'/#/p/'+encodeURIComponent(slug));res.setHeader('Cache-Control','no-store');return res.end()}
 /* Product not found, or the database was slow: still serve the app itself, it opens the product by its address */
 if(!p){res.statusCode=dbOk?404:200;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.end(html)}
 const v=(p.product_variants||[]).sort((a,b)=>a.sort-b.sort),imgs=v.flatMap(x=>(x.images||[]).slice(0,2)).slice(0,6),img=og(imgs,base);
 const title=`${p.name} - Brosha's Closet`,desc=`৳${p.price}${p.old_price?` (আগে ৳${p.old_price})`:''} | ${(p.description||'').slice(0,150)}`.trim(),url=base+'/product/'+encodeURIComponent(slug);
 const inStock=v.some(x=>Object.values(x.sizes||{}).some(n=>+n>0));
 const ld={'@context':'https://schema.org','@type':'Product',name:p.name,description:(p.description||p.name).slice(0,300),image:imgs,brand:{'@type':'Brand',name:"Brosha's Closet"},offers:{'@type':'Offer',url,priceCurrency:'BDT',price:String(p.price),availability:inStock?'https://schema.org/InStock':'https://schema.org/OutOfStock'}};
 const head=`<title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${e(url)}"><meta property="og:type" content="product"><meta property="og:site_name" content="Brosha's Closet"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${e(url)}">${img?`<meta property="og:image" content="${e(img)}">`:''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(title)}"><meta name="twitter:description" content="${e(desc)}">${img?`<meta name="twitter:image" content="${e(img)}">`:''}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>`;
 const out=html.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta name="description"[^>]*>/,'').replace(/<link rel="canonical"[^>]*>/,'').replace(/<meta (?:property|name)="(?:og|twitter):[^>]*>/g,'').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'').replace('</head>',head+'</head>');
 res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=600');
 res.end(out);
};
