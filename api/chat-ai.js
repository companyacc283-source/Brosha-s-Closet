// Brosha AI Sales Agent - test endpoint (does NOT replace /api/chat)
// Vercel env needed: GROQ_API_KEY, SUPABASE_SERVICE_KEY  (optional: GROQ_MODEL)
const GROQ = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const GK = process.env.GROQ_API_KEY, KEY = process.env.SUPABASE_SERVICE_KEY;
const SBU = 'https://guejjcyzbmagriskgmop.supabase.co/rest/v1/';
const FAIL = { reply: 'দুঃখিত, এখন উত্তর দিতে পারছি না।' };

const sb = async (path, o = {}) => {
  const r = await fetch(SBU + path, { ...o, headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(o.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(t);
  return t ? JSON.parse(t) : [];
};

const TOOLS = [
  { type: 'function', function: { name: 'check_offer', description: 'কাস্টমার কম দাম চাইলে এটি দিয়ে যাচাই করো। দাম নিজে ঠিক কোরো না।', parameters: { type: 'object', properties: { product_id: { type: 'string' }, offered_price: { type: 'number' } }, required: ['product_id', 'offered_price'] } } },
  { type: 'function', function: { name: 'save_customer', description: 'কাস্টমার নিজে নাম ও মোবাইল নম্বর দিলে সংরক্ষণ করো।', parameters: { type: 'object', properties: { name: { type: 'string' }, phone: { type: 'string' } }, required: ['name'] } } }
];

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const out = { groq_key: !!GK, supabase_key: !!KEY };
    const short = e => String(e && e.message || e).slice(0, 160);
    try { if (KEY) { await sb('products?select=id&limit=1'); out.products_ok = true; } } catch (e) { out.products_ok = false; out.products_err = short(e); }
    try { if (KEY) { await sb('ai_settings?id=eq.1&select=ai_enabled'); out.ai_tables_ok = true; } } catch (e) { out.ai_tables_ok = false; out.ai_tables_err = short(e); }
    try { if (GK) { const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + GK } }); out.groq_ok = r.ok; if (!r.ok) out.groq_status = r.status; } } catch (e) { out.groq_ok = false; }
    return res.json(out);
  }
  if (req.method !== 'POST') return res.status(405).json(FAIL);
  try {
    if (!KEY || !GK) return res.json(FAIL);
    const body = req.body || {};
    const session = String(body.session || Math.random().toString(36).slice(2)).slice(0, 64);
    const hist = (body.messages || []).slice(-12).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 800) }));
    const last = hist[hist.length - 1];
    if (!last || last.role !== 'user') return res.json(FAIL);

    let cfg = null; try { [cfg] = await sb('ai_settings?id=eq.1&select=ai_enabled'); } catch (e) {}
    if (cfg && cfg.ai_enabled === false) return res.json(FAIL);

    const [prods, sets, rules] = await Promise.all([
      sb('products?is_active=eq.true&select=*,product_variants(*)'),
      sb('settings?select=key,value'),
      sb('ai_product_rules?select=product_id,min_price').catch(() => [])
    ]);
    const S = {}; sets.forEach(r => S[r.key] = r.value);
    const origin = 'https://' + (req.headers.host || 'brosha-s-closet.vercel.app');

    let conv = null;
    try {
      conv = (await sb('ai_conversations?session_id=eq.' + encodeURIComponent(session) + '&select=id&limit=1'))[0];
      if (!conv) conv = (await sb('ai_conversations', { method: 'POST', body: JSON.stringify({ session_id: session }) }))[0];
    } catch (e) {}
    const log = async (role, content) => { try { if (conv) await sb('ai_messages', { method: 'POST', body: JSON.stringify({ conversation_id: conv.id, role, content }) }); } catch (e) {} };
    await log('user', last.content);

    const list = prods.map(p => {
      const vs = (p.product_variants || []).map(v => (v.color || '-') + ' [' + Object.entries(v.sizes || {}).filter(([, n]) => +n > 0).map(([k]) => k).join('/') + ']').join('; ');
      return `id=${p.id} | ${p.name} | ৳${p.price}${p.old_price ? ' (আগে ৳' + p.old_price + ')' : ''} | রঙ/সাইজ স্টকে: ${vs || 'স্টক নেই'} | ${origin}/product/${p.slug}`;
    }).join('\n');

    const sys = `তুমি "Brosha's Closet" (ডেমরা, ঢাকা) এর AI সেলসম্যান। তুমি একটি AI, মানুষ নও - কেউ জিজ্ঞেস করলে সৎভাবে বলো।
নিয়ম:
- ছোট, বন্ধুসুলভ বাংলায় উত্তর দাও (কাস্টমার ইংরেজিতে লিখলে ইংরেজিতে)। ২-৪ লাইনের বেশি নয়।
- শুধু নিচের পণ্য তালিকা থেকে দাম, রঙ, সাইজ ও স্টক বলো। তালিকায় না থাকলে বানিয়ে বোলো না; বলো টিম জানাবে।
- কাস্টমারের পছন্দ (বাজেট, সাইজ, রঙ) জিজ্ঞেস করে ১-২টি মানানসই পণ্য সাজেস্ট করো এবং পণ্যের লিংক দাও।
- কাস্টমার কম দাম চাইলে অবশ্যই check_offer টুল ব্যবহার করো। টুলের ফলাফলের বাইরে কখনো ছাড় দিয়ো না। ন্যূনতম দাম কখনো বোলো না। অফার গৃহীত হলে বলো: অর্ডারের "নোট" ঘরে "AI অফার ৳দাম" লিখে দিতে, আমাদের টিম কনফার্ম করবে।
- অর্ডার করতে: পণ্যের পেজে রঙ ও সাইজ বেছে "অর্ডার নাও" চাপতে বলো। কাস্টমার নাম/ফোন দিলে save_customer ব্যবহার করো।
- শুধু দোকান, পণ্য, অর্ডার, ডেলিভারি ও পেমেন্ট নিয়ে কথা বলো। প্রেম, ব্যক্তিগত বা অপ্রাসঙ্গিক বিষয়ে ভদ্রভাবে দোকানের প্রসঙ্গে ফিরে এসো।
- রিটার্ন, অভিযোগ বা অজানা বিষয়ে টিমের কাছে পাঠাও।
দোকানের তথ্য:
ডেলিভারি চার্জ: ঢাকা জেলায় ৳${S.d_in || '?'}, ঢাকার বাইরে ৳${S.d_out || '?'}। সারা বাংলাদেশে ডেলিভারি।
পেমেন্ট: ক্যাশ অন ডেলিভারি${S.bkash ? ', bKash ' + S.bkash : ''}${S.nagad ? ', Nagad ' + S.nagad : ''}${S.rocket ? ', Rocket ' + S.rocket : ''}
${S.info ? 'অতিরিক্ত তথ্য: ' + S.info : ''}
WhatsApp: ${String(S.wa || '').replace(/\D/g, '') ? 'https://wa.me/' + String(S.wa).replace(/\D/g, '') : 'নেই'}
পণ্য তালিকা:
${list || '(এখনো কোনো পণ্য নেই)'}`;

    const runTool = async (name, a) => {
      if (name === 'check_offer') {
        const p = prods.find(x => String(x.id) === String(a.product_id));
        const offer = Math.round(+a.offered_price), price = +(p && p.price);
        if (!p || !(offer > 0)) return { error: 'পণ্য বা দাম সঠিক নয়' };
        if (offer >= price) return { accepted: true, final_price: price };
        const rule = rules.find(x => String(x.product_id) === String(p.id));
        const min = rule ? +rule.min_price : price;
        if (offer >= min) { await log('system', `অফার গৃহীত: ${p.name} - ৳${offer} (লিস্ট ৳${price})`); return { accepted: true, final_price: offer }; }
        if (min >= price) return { accepted: false, counter_price: price, note: 'এই পণ্যে ছাড় নেই' };
        const counter = Math.min(price, Math.max(min, Math.ceil(((price + min) / 2) / 10) * 10));
        return { accepted: false, counter_price: counter };
      }
      if (name === 'save_customer') {
        const phone = String(a.phone || '').replace(/\D/g, '');
        try { if (conv) await sb('ai_conversations?id=eq.' + conv.id, { method: 'PATCH', body: JSON.stringify({ customer_name: String(a.name || '').slice(0, 80), customer_phone: /^01\d{9}$/.test(phone) ? phone : null, updated_at: new Date().toISOString() }) }); } catch (e) {}
        return { saved: true };
      }
      return { error: 'unknown tool' };
    };

    const msgs = [{ role: 'system', content: sys }, ...hist];
    let reply = '';
    for (let i = 0; i < 4 && !reply; i++) {
      const r = await fetch(GROQ, { method: 'POST', headers: { Authorization: 'Bearer ' + GK, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: MODEL, messages: msgs, tools: TOOLS, temperature: 0.4, max_tokens: 500 }) });
      if (!r.ok) throw new Error(await r.text());
      const m = (await r.json()).choices[0].message;
      if (!m.tool_calls || !m.tool_calls.length) { reply = (m.content || '').trim(); break; }
      msgs.push(m);
      for (const c of m.tool_calls) {
        let a = {}; try { a = JSON.parse(c.function.arguments || '{}'); } catch (e) {}
        msgs.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(await runTool(c.function.name, a)) });
      }
    }
    if (!reply) return res.json(FAIL);
    await log('assistant', reply);
    return res.json({ reply });
  } catch (e) {
   console.error('CHAT_ERR', String(e && e.message || e).slice(0, 500));return res.json(FAIL);
  }
};
