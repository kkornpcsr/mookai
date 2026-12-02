// เก็บไฟล์หน้าแอปไว้ในเครื่อง ให้เปิดเร็ว และเปิดหน้าแอปได้แม้เน็ตหลุดชั่วคราว
// ข้อมูลบัญชีไม่ถูกเก็บที่นี่ ยังดึงจาก Google Sheet ทุกครั้ง
const CACHE = "papa-accounting-v3";
const SHELL = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(SHELL.map(url => cache.add(url).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// ไฟล์ของแอปเอง: ลองโหลดใหม่จากเน็ตก่อน (จะได้เวอร์ชันล่าสุดเสมอ) ถ้าไม่มีเน็ตค่อยใช้ของที่เก็บไว้
// cache:"no-cache" = ถาม GitHub ทุกครั้งว่ามีไฟล์ใหม่ไหม (ไม่ใช้ของเก่าที่ browser จำไว้ 10 นาที)
// สัญญาณแย่ (Korn 2 ธ.ค.): รอเน็ตไม่เกิน 3 วิ เกินนั้นเปิดจากที่เก็บในเครื่องไปก่อน ของใหม่ที่โหลดเสร็จทีหลังจะเก็บไว้ใช้รอบหน้า
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const net = fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
    return res;
  });
  const fromCache = () => caches.match(req).then(hit => hit || caches.match("./index.html"));
  event.waitUntil(net.catch(() => null)); // ให้โหลดต่อจนเสร็จแม้ตอบจากเครื่องไปแล้ว
  event.respondWith(new Promise(resolve => {
    let done = false;
    const give = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(() => fromCache().then(hit => give(hit)), 3000);
    net.then(res => { clearTimeout(t); give(res); })
      .catch(() => { clearTimeout(t); fromCache().then(hit => hit ? give(hit) : give(Response.error())); });
  }));
});
