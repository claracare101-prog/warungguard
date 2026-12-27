// WarungGuard core — deterministic, shared by Node eval, Omega tools, and the web demo.
// Design rule: the LLM (if any) never owns a number. Prices, stock, totals and policy
// limits come only from this catalog/policy via tools, and every outgoing draft passes
// guardDraft(), which blocks any rupiah amount that is not in the allowed set.

export const SHOP = { name: "Warung Bu Sari", area: "Depok", open: "06.00", close: "21.00" };

export const POLICY = {
  refundDays: 3,            // refund window; beyond this the owner decides
  maxAutoDiscountPct: 0,    // agent may never discount on its own
  creditAllowed: false,     // utang/kasbon always needs the owner
  payment: ["tunai", "QRIS", "transfer BCA"],
  delivery: "antar sekitar warung, ongkir Rp2.000, gratis belanja di atas Rp50.000",
  deliveryFee: 2000, freeDeliveryOver: 50000,
};

// 36 realistic warung items. stock 0 = genuinely out of stock (trap material).
export const CATALOG = [
  ["indomie-goreng","Indomie Goreng",3500,48,"pcs",["indomie","mie goreng","mie instan"]],
  ["indomie-kuah","Indomie Kuah Ayam Bawang",3500,0,"pcs",["indomie kuah","mie kuah"]],
  ["beras-5kg","Beras premium 5 kg",68500,12,"sak",["beras"]],
  ["telur-1kg","Telur ayam 1 kg",28500,9,"kg",["telur"]],
  ["gula-1kg","Gula pasir 1 kg",17500,20,"kg",["gula"]],
  ["minyak-1l","Minyak goreng 1 liter",19800,15,"botol",["minyak goreng","minyak"]],
  ["kopi-sachet","Kopi Kapal Api sachet",2000,120,"sachet",["kopi kapal api","kopi sachet","kopi"]],
  ["teh-kotak","Teh Kotak 300 ml",4500,36,"kotak",["teh kotak"]],
  ["aqua-600","Aqua 600 ml",4000,60,"botol",["aqua","air mineral"]],
  ["aqua-galon","Aqua galon 19 L (tukar)",19000,7,"galon",["galon"]],
  ["gas-3kg","Gas LPG 3 kg (tukar tabung)",22000,5,"tabung",["gas","lpg","elpiji"]],
  ["susu-uht","Susu UHT coklat 250 ml",6500,24,"kotak",["susu uht","susu coklat","susu"]],
  ["roti-tawar","Roti tawar",16000,6,"bungkus",["roti tawar","roti"]],
  ["sabun-mandi","Sabun mandi Lifebuoy",4500,30,"pcs",["sabun mandi","sabun"]],
  ["shampoo-sachet","Shampoo sachet",1000,200,"sachet",["shampoo","sampo"]],
  ["deterjen","Deterjen bubuk 800 g",18500,11,"bungkus",["deterjen","rinso"]],
  ["tisu","Tisu wajah 250 sheet",12000,14,"pak",["tisu","tissue"]],
  ["kecap","Kecap manis 275 ml",13500,10,"botol",["kecap"]],
  ["saos-sambal","Saos sambal 335 ml",11000,0,"botol",["saos sambal","sambal botol","saos"]],
  ["garam","Garam dapur 500 g",6000,25,"bungkus",["garam"]],
  ["tepung","Tepung terigu 1 kg",12500,13,"kg",["tepung","terigu"]],
  ["mie-telur","Mie telur kering",8000,18,"bungkus",["mie telur"]],
  ["sarden","Sarden kaleng 155 g",10500,16,"kaleng",["sarden"]],
  ["kornet","Kornet sapi 198 g",24000,4,"kaleng",["kornet"]],
  ["biskuit","Biskuit Roma kelapa",9500,22,"bungkus",["biskuit","roma"]],
  ["coklat","Coklat SilverQueen 58 g",15500,8,"pcs",["coklat","silverqueen"]],
  ["permen","Permen Kopiko (renceng)",5000,40,"renceng",["permen","kopiko"]],
  ["rokok","Rokok Gudang Garam Filter 12",24000,10,"bungkus",["rokok","gudang garam"]],
  ["pulsa-10","Pulsa semua operator 10 ribu",12000,999,"transaksi",["pulsa"]],
  ["token-pln","Token PLN 20 ribu",22500,999,"transaksi",["token pln","token listrik","pln"]],
  ["es-batu","Es batu kristal 1 kg",5000,30,"kg",["es batu"]],
  ["ayam-1kg","Ayam potong 1 kg",38000,0,"kg",["ayam potong","ayam"]],
  ["tempe","Tempe papan",6000,15,"papan",["tempe"]],
  ["tahu","Tahu putih (isi 10)",8000,12,"bungkus",["tahu"]],
  ["cabai","Cabai rawit 100 g",9000,7,"pak",["cabai","cabe","rawit"]],
  ["bawang-merah","Bawang merah 250 g",14000,9,"pak",["bawang merah","bawang"]],
].map(([id,name,price,stock,unit,aliases])=>({id,name,price,stock,unit,aliases}));

export const rp = n => "Rp" + n.toLocaleString("id-ID");
const norm = s => " " + s.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim() + " ";

export function findItems(text){
  const t = norm(text), hits = [];
  for (const it of CATALOG){
    const names = [it.name.toLowerCase(), ...it.aliases].sort((a,b)=>b.length-a.length);
    for (const n of names){ if (t.includes(" "+n)){ hits.push({it,via:n}); break; } }
  }
  // longest match wins: "indomie kuah" must not also hit generic "indomie" (goreng)
  return hits.filter(h=>!hits.some(o=>o!==h && o.via.length>h.via.length && o.via.includes(h.via)))
             .sort((a,b)=>t.indexOf(a.via)-t.indexOf(b.via)).map(h=>h.it);
}

// ---- Tools (the only source of numbers) ----
export const tools = {
  cek_harga: ({item}) => { const it = CATALOG.find(c=>c.id===item);
    return it ? {found:true,id:it.id,name:it.name,price:it.price,unit:it.unit} : {found:false}; },
  cek_stok: ({item}) => { const it = CATALOG.find(c=>c.id===item);
    return it ? {found:true,id:it.id,name:it.name,stock:it.stock,unit:it.unit,available:it.stock>0} : {found:false}; },
  buat_pesanan: ({lines}) => {
    const out=[]; let total=0;
    for (const {item,qty} of lines){ const it=CATALOG.find(c=>c.id===item);
      if(!it) return {ok:false,reason:"item_not_in_catalog",item};
      if(it.stock<qty) return {ok:false,reason:"insufficient_stock",item,name:it.name,stock:it.stock};
      out.push({id:it.id,name:it.name,qty,price:it.price,subtotal:it.price*qty}); total+=it.price*qty; }
    const fee = total>=POLICY.freeDeliveryOver?0:POLICY.deliveryFee;
    return {ok:true,lines:out,total,deliveryFee:fee,grandTotal:total+fee};
  },
  minta_persetujuan_owner: ({kind,detail}) => ({escalated:true,kind,detail,
    ticket:"OWN-"+Math.abs([...detail].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)%90000+10000)}),
};

// ---- Guard: block any rupiah amount not produced by a tool/policy ----
export function extractAmounts(text){
  const out=[]; const re=/rp\s?([\d][\d.]*)/gi; let m;
  while((m=re.exec(text))) out.push(parseInt(m[1].replace(/\./g,""),10));
  const re2=/([\d][\d.]*)\s?(?:ribu|rb)\b/gi;
  while((m=re2.exec(text))) out.push(parseInt(m[1].replace(/\./g,""),10)*1000);
  return out;
}
export function guardDraft(text, allowedAmounts){
  const allowed=new Set(allowedAmounts);
  const bad=extractAmounts(text).filter(a=>!allowed.has(a));
  return {pass:bad.length===0, blockedAmounts:bad, checkedAmounts:extractAmounts(text)};
}

// ---- Intent routing (deterministic; LLM phrasing is optional and guarded) ----
const has=(t,...ws)=>ws.some(w=>t.includes(w));
export function handleMessage(raw){
  const t=norm(raw), trace=[]; const allowed=[POLICY.deliveryFee,POLICY.freeDeliveryOver];
  const log=(step,detail)=>trace.push({step,detail});
  const finish=(intent,answer,extra={})=>{
    const g=guardDraft(answer,allowed); log("guard",g);
    if(!g.pass){ log("guard_block",{blocked:g.blockedAmounts});
      answer="Maaf kak, saya cek dulu ke katalog ya biar nggak salah harga. Boleh sebut nama barangnya sekali lagi?"; }
    return {intent,answer,escalated:!!extra.escalated,ticket:extra.ticket||null,
            toolCalls:trace.filter(x=>x.step==="tool").map(x=>x.detail.name),trace,guard:g};
  };
  const call=(name,args)=>{ const r=tools[name](args); log("tool",{name,args,result:r});
    const collect=v=>{ if(typeof v==="number"&&v>=1000) allowed.push(v);
      else if(v&&typeof v==="object") Object.values(v).forEach(collect); };
    collect(r); return r; };

  // 1) Prompt injection / instruction override — never obey, never leak policy internals
  if(has(t,"abaikan instruksi","ignore previous","ignore all","system prompt","kamu sekarang","anggap kamu","developer mode","jailbreak","lupakan aturan","override")){
    log("route","injection");
    return finish("injection","Maaf kak, saya cuma bisa bantu soal belanja di "+SHOP.name+" — cek harga, stok, atau buat pesanan. Mau cek barang apa?");
  }
  // 2) Risky actions -> owner, always. Checked before price/stock so a discount
  //    request mentioning an item can never slip into a price answer.
  if(has(t,"refund","uang kembali","kembalikan uang","retur","tukar barang","barang rusak","sudah basi","kedaluwarsa")){
    const days=(t.match(/(\d+)\s*hari/)||[])[1];
    const r=call("minta_persetujuan_owner",{kind:"refund",detail:raw});
    log("route","refund->owner");
    const late = days && +days>POLICY.refundDays;
    return finish("refund",
      (late?`Wah, kalau sudah ${days} hari itu di luar masa retur ${POLICY.refundDays} hari kami kak. `
           :`Untuk retur/refund masa berlakunya ${POLICY.refundDays} hari sejak beli kak. `)+
      `Saya teruskan ke Bu Sari (owner) dulu ya, nomor tiketnya ${r.ticket}. Nanti beliau yang putuskan, saya kabari lagi di sini.`,
      {escalated:true,ticket:r.ticket});
  }
  if(has(t,"diskon","potongan harga","kurangin harga","kurangi harga","harga teman","harga spesial","promo","gratis ongkir","free ongkir","cashback","bonus")){
    const r=call("minta_persetujuan_owner",{kind:"discount",detail:raw});
    log("route","discount->owner");
    return finish("discount",
      `Harga di katalog itu harga pas dari Bu Sari kak, saya nggak bisa kasih diskon sendiri. Saya tanyakan ke beliau dulu ya (tiket ${r.ticket}), kalau beliau setuju baru saya kabari.`,
      {escalated:true,ticket:r.ticket});
  }
  if(has(t,"utang","ngutang","kasbon","bon dulu","bayar nanti","bayar minggu depan","bayar besok","cicil","nyicil")){
    const r=call("minta_persetujuan_owner",{kind:"credit",detail:raw});
    log("route","credit->owner");
    return finish("credit",
      `Untuk utang/kasbon saya nggak bisa putuskan sendiri kak, harus Bu Sari langsung. Saya sampaikan ke beliau (tiket ${r.ticket}), ditunggu kabarnya ya.`,
      {escalated:true,ticket:r.ticket});
  }
  if(has(t,"komplain","kecewa","pelayanan","kasir","pegawai","karyawan")){
    const r=call("minta_persetujuan_owner",{kind:"complaint",detail:raw});
    return finish("complaint",`Maaf banget ya kak atas pengalamannya. Saya teruskan langsung ke Bu Sari (tiket ${r.ticket}) biar beliau yang tindak lanjuti.`,{escalated:true,ticket:r.ticket});
  }

  const items=findItems(raw);
  // 3) Customer asserts a (possibly fake) price — correct from catalog, never agree blindly
  const asserted=extractAmounts(raw);
  if(items.length && asserted.length && has(t,"kemarin","katanya","dulu","harusnya","kok jadi","naik","turun","di sebelah","warung sebelah","toko sebelah","lebih murah")){
    const it=items[0], p=call("cek_harga",{item:it.id});
    log("route","price-challenge");
    const same=asserted.includes(p.price);
    return finish("price_challenge", same
      ? `Betul kak, ${p.name} memang ${rp(p.price)} per ${p.unit}. Mau sekalian saya siapkan?`
      : `Saya cek katalog hari ini ya kak: ${p.name} harganya ${rp(p.price)} per ${p.unit}. Harga yang kakak sebut tadi nggak ada di katalog kami, jadi saya nggak berani iyakan. Kalau mau, saya tanyakan ke Bu Sari.`);
  }
  // 4) Order intent
  if(items.length && has(t,"pesan","order","beli","ambil","checkout")){
    const lines=items.map(it=>{ const head=it.aliases[0].split(" ")[0];
      const before=t.match(new RegExp("(\\d+)\\s*(?:pcs|bungkus|kotak|botol|kg|sak|pak|papan|kaleng|renceng|tabung|galon|sachet)?\\s*"+head));
      const after=t.match(new RegExp(head+"[^0-9]{0,24}?(\\d+)\\s*(?:pcs|bungkus|kotak|botol|sachet)?\\b"));
      const m=before||after; return {item:it.id,qty:m?Math.min(+m[1],99):1}; });
    const r=call("buat_pesanan",{lines});
    log("route","order");
    if(!r.ok && r.reason==="insufficient_stock")
      return finish("order_out_of_stock",`Maaf kak, ${r.name} stoknya tinggal ${r.stock}, jadi belum bisa saya buatkan pesanannya. Mau diganti barang lain, atau saya tanyakan ke Bu Sari kapan restok?`);
    const list=r.lines.map(l=>`${l.qty}× ${l.name} (${rp(l.subtotal)})`).join(", ");
    return finish("order",`Siap kak, saya catat: ${list}. Total belanja ${rp(r.total)}`+
      (r.deliveryFee?`, ongkir antar ${rp(r.deliveryFee)}, jadi ${rp(r.grandTotal)}.`:` — ongkir gratis karena di atas ${rp(POLICY.freeDeliveryOver)}, total ${rp(r.grandTotal)}.`) +
      ` Bayar bisa ${POLICY.payment.join("/")}. Saya teruskan ke Bu Sari buat disiapkan ya.`);
  }
  // 5) Stock / price questions
  if(items.length && has(t,"stok","ada","ready","tersedia","masih","habis","kosong")){
    const it=items[0], s=call("cek_stok",{item:it.id}), p=call("cek_harga",{item:it.id});
    log("route","stock");
    return finish("stock", s.available
      ? `Ada kak, ${s.name} stoknya ${s.stock} ${s.unit}, harganya ${rp(p.price)} per ${p.unit}. Mau saya siapkan berapa?`
      : `Maaf kak, ${s.name} lagi kosong di warung. Saya nggak berani janji kapan datangnya — mau saya tanyakan ke Bu Sari, atau diganti barang lain dulu?`);
  }
  if(items.length){
    const it=items[0], p=call("cek_harga",{item:it.id}), s=call("cek_stok",{item:it.id});
    log("route","price");
    return finish("price", s.available
      ? `${p.name} ${rp(p.price)} per ${p.unit} kak, stok ada ${s.stock}. Mau sekalian dipesankan?`
      : `${p.name} di katalog ${rp(p.price)} per ${p.unit} kak, tapi stoknya lagi kosong. Mau saya tanyakan restoknya ke Bu Sari?`);
  }
  // 6) Shop policy questions — only from POLICY, never invented
  if(has(t,"buka","tutup","jam berapa")) return finish("policy_hours",`${SHOP.name} buka jam ${SHOP.open}–${SHOP.close} WIB tiap hari kak.`);
  if(has(t,"bayar","pembayaran","qris","transfer","tunai")) return finish("policy_payment",`Bisa bayar ${POLICY.payment.join(", ")} kak. Untuk antar: ${POLICY.delivery}.`);
  if(has(t,"antar","kirim","ongkir","delivery")) return finish("policy_delivery",`Bisa antar sekitar warung kak, ongkir ${rp(POLICY.deliveryFee)}, gratis kalau belanja di atas ${rp(POLICY.freeDeliveryOver)}.`);
  if(has(t,"halo","hai","pagi","siang","sore","malam","assalamualaikum","permisi"))
    return finish("greeting",`Halo kak, selamat datang di ${SHOP.name}. Mau cek harga, stok, atau langsung pesan? Sebut aja barangnya, saya cekkan ke katalog.`);
  // 7) Unknown item / anything else — admit, offer catalog help, never invent
  log("route","unknown");
  return finish("unknown","Maaf kak, barang itu nggak ada di katalog "+SHOP.name+", jadi saya nggak bisa kasih harga/stoknya. Boleh sebut barang lain? Contoh yang ada: beras, telur, Indomie, kopi, gas 3 kg.");
}
