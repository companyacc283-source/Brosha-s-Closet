/* Share-preview image: whole product photo in 1200x630 on a plain white background (no blur, nothing cropped) */
const sharp=require('sharp');
const OK='https://guejjcyzbmagriskgmop.supabase.co/storage/v1/object/public/';
module.exports=async(req,res)=>{
 const u=String(req.query.u||'');
 if(!u.startsWith(OK)){res.statusCode=400;return res.end('bad url')}
 try{
  const r=await fetch(u);if(!r.ok)throw new Error('fetch '+r.status);
  const src=Buffer.from(await r.arrayBuffer());
  const base=await sharp(src).rotate().toBuffer();
  const bg=await sharp({create:{width:1200,height:630,channels:3,background:'#ffffff'}}).jpeg().toBuffer();
  const fg=await sharp(base).resize(1200,630,{fit:'inside'}).toBuffer();
  const out=await sharp(bg).composite([{input:fg,gravity:'centre'}]).jpeg({quality:82}).toBuffer();
  res.setHeader('Content-Type','image/jpeg');
  res.setHeader('Cache-Control','public, s-maxage=31536000, immutable');
  res.end(out);
 }catch(x){
  res.statusCode=302;res.setHeader('Location',u);res.end();
 }
};
