/* Facebook post image: whole product photo on a 4:5 (1080x1350) white canvas - shows big & full in the feed */
const sharp=require('sharp');
const OK='https://guejjcyzbmagriskgmop.supabase.co/storage/v1/object/public/';
module.exports=async(req,res)=>{
 const u=String(req.query.u||'');
 if(!u.startsWith(OK)){res.statusCode=400;return res.end('bad url')}
 try{
  const r=await fetch(u);if(!r.ok)throw new Error('fetch '+r.status);
  const out=await sharp(Buffer.from(await r.arrayBuffer())).rotate()
   .resize(1080,1350,{fit:'contain',background:'#ffffff'}).flatten({background:'#ffffff'}).jpeg({quality:90}).toBuffer();
  res.setHeader('Content-Type','image/jpeg');
  res.setHeader('Content-Disposition','inline; filename="brosha-post.jpg"');
  res.setHeader('Cache-Control','public, s-maxage=86400');
  res.end(out);
 }catch(e){res.statusCode=302;res.setHeader('Location',u);res.end()}
};
