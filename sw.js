const V='docnot-v4';
const FILES=["./", "index.html", "manifest.webmanifest", "vendor/vexflow-bravura.js", "vendor/Tone.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "samples/A2.mp3", "samples/A3.mp3", "samples/A4.mp3", "samples/A5.mp3", "samples/A6.mp3", "samples/C2.mp3", "samples/C3.mp3", "samples/C4.mp3", "samples/C5.mp3", "samples/C6.mp3", "samples/Ds2.mp3", "samples/Ds3.mp3", "samples/Ds4.mp3", "samples/Ds5.mp3", "samples/Ds6.mp3", "samples/Fs2.mp3", "samples/Fs3.mp3", "samples/Fs4.mp3", "samples/Fs5.mp3", "samples/Fs6.mp3"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
 if(r.mode==='navigate'||r.url.endsWith('/index.html')){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put(r,c));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));return}
 e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&new URL(r.url).origin===location.origin){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})))});
