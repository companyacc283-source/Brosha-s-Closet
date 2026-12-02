/* Share-preview image (1200x630): puts several whole product photos side by side so the card is filled
   and nothing is cropped or blurred. One photo -> centered on white. */
const sharp=require('sharp');
const OK='https://guejjcyzbmagriskgmop.supabase.co/storage/v1/object/public/';
const W=1200,H=630,GAP=8;
module.exports=async(req,res)=>{
 const urls=String(req.query.u||'').split('|').filter(Boolean).slice(0,4);
 if(!urls.length||!urls.every(x=>x.startsWith(OK))){res.statusCode=400;return res.end('bad url')}
 try{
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
  let x=Math.max(0,Math.floor((W-total)/2));const top=Math.max(0,Math.floor((H-best.h)/2));
  const layers=[];
  for(let i=0;i<use.length;i++){
   layers.push({input:await sharp(use[i].data).resize(widths[i],best.h,{fit:'fill'}).toBuffer(),left:x,top});
   x+=widths[i]+GAP;
  }
  const out=await sharp({create:{width:W,height:H,channels:3,background:'#ffffff'}}).composite(layers).jpeg({quality:84}).toBuffer();
  res.setHeader('Content-Type','image/jpeg');
  res.setHeader('Cache-Control','public, s-maxage=31536000, immutable');
  res.end(out);
 }catch(e){
  res.statusCode=302;res.setHeader('Location',urls[0]);res.end();
 }
};
