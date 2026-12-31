// Nhắc tập mỗi ngày. Trang web gọi: key, save, off, test. Lịch trong database gọi: tick.
// Tắt "Verify JWT" cho function này: khách chưa đăng nhập cũng dùng được, còn tick có mã riêng.
const ORIGINS = ["https://clefinitely.com", "https://www.clefinitely.com"];
// Chỉ gửi tới dịch vụ thông báo thật của trình duyệt, không gửi tới địa chỉ tùy ý.
const HOSTS = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

const te = new TextEncoder();
export const b64u = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

// RFC 8291 (aes128gcm): chỉ máy nhận mới đọc được nội dung.
export async function encrypt(text: string, p256dh: string, auth: string) {
  const ua = unb64u(p256dh);
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(unb64u(auth), shared, cat(te.encode("WebPush: info\0"), ua, as), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, ct);
}

// RFC 8292 (VAPID): chữ ký cho biết thông báo đến từ Clefinitely.
export async function vapid(endpoint: string, pub: string, priv: JsonWebKey) {
  const k = await crypto.subtle.importKey("jwk", priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o: unknown) => b64u(te.encode(JSON.stringify(o)));
  const body = part({ typ: "JWT", alg: "ES256" }) + "." +
    part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://clefinitely.com" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(body));
  return `vapid t=${body}.${b64u(sig)}, k=${pub}`;
}

type Row = { endpoint: string; p256dh: string; auth: string; at_min: number; lang: string; streak: number; note: string | null; note_ms: number | null; gap: number };

export function message(r: Row) {
  const vi = r.lang !== "en";
  if (r.gap >= 7) return vi ? ["Lời nhắc tạm nghỉ từ hôm nay", "Khi nào muốn tập lại, cứ mở app."]
    : ["Reminders are taking a break", "Whenever you want to practice again, just open the app."];
  const day = r.at_min < 17 * 60;
  const sun = vi ? [day ? "Còn 5 phút là mặt trời lên" : "Còn 5 phút là trăng lên", "Tập một bài ngắn trước khi hết ngày."]
    : [day ? "Five minutes to sunrise" : "Five minutes to moonrise", "Fit in a short session today."];
  const s = ((r.note_ms || 0) / 1000).toFixed(1);
  const note = r.note && r.note_ms ? (vi ? [`Nốt ${r.note} đang chờ`, `Lần trước mất ${s.replace(".", ",")} giây. Thử lại nhé.`]
    : [`${r.note} is waiting`, `${s} seconds last time. Give it another go.`]) : null;
  // Chuỗi ngày chỉ còn khi hôm qua có tập.
  const streak = r.gap === 1 && r.streak >= 3 ? (vi ? [`Chuỗi ${r.streak} ngày`, "Tập hôm nay để thắp thêm một ngôi sao."]
    : [`${r.streak}-day streak`, "Practice today to light another star."]) : null;
  const pool = [note, streak, sun].filter(Boolean) as string[][];
  return pool[(r.gap === 1 ? r.streak : r.gap) % pool.length];
}

const env = (k: string) => Deno.env.get(k) || "";
function secret() {
  try { const o = JSON.parse(env("SUPABASE_SECRET_KEYS")); const v = o.default || Object.values(o)[0]; if (v) return String(v); } catch (_) { /* dự án cũ */ }
  return env("SUPABASE_SERVICE_ROLE_KEY");
}
async function rpc(fn: string, args: unknown = {}) {
  const k = secret();
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(args),
    headers: { "Content-Type": "application/json", apikey: k, ...(k.startsWith("sb_") ? {} : { Authorization: `Bearer ${k}` }) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
async function keys() {
  let [k] = await rpc("push_keys");
  if (!k.pub) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
    [k] = await rpc("push_keys", { p_pub: b64u(await crypto.subtle.exportKey("raw", p.publicKey)), p_priv: await crypto.subtle.exportKey("jwk", p.privateKey) });
  }
  return k as { pub: string; priv: JsonWebKey; cron_key: string };
}
async function push(r: Row, k: { pub: string; priv: JsonWebKey }) {
  const [title, body] = message(r);
  const res = await fetch(r.endpoint, { method: "POST", redirect: "manual", body: await encrypt(JSON.stringify({ title, body }), r.p256dh, r.auth),
    headers: { Authorization: await vapid(r.endpoint, k.pub, k.priv), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "normal" } });
  if (res.status === 404 || res.status === 410) await rpc("push_off", { p_endpoint: r.endpoint });   // máy đã gỡ app hoặc chặn
  else if (!res.ok) console.error("push", new URL(r.endpoint).host, res.status, (await res.text()).slice(0, 200));
  return res.status;
}

const okEnd = (e: unknown) => { try { const u = new URL(String(e)); return u.protocol === "https:" && !u.port && HOSTS.test(u.hostname) && String(e).length < 1000; } catch (_) { return false; } };
const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;

export async function handle(req: Request) {
  const o = req.headers.get("origin") || "";
  const h = { "Access-Control-Allow-Origin": ORIGINS.includes(o) || /^http:\/\/localhost(:\d+)?$/.test(o) ? o : ORIGINS[0], Vary: "Origin",
    "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST", "Content-Type": "application/json" };
  const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return out({ error: "method" }, 405);
  // deno-lint-ignore no-explicit-any
  let b: any; try { b = JSON.parse((await req.text()).slice(0, 4000)); } catch (_) { return out({ error: "json" }, 400); }
  try {
    if (b.do === "key") return out({ key: (await keys()).pub });
    if (b.do === "tick") {
      const k = await keys();
      if (req.headers.get("x-cron-key") !== k.cron_key) return out({ error: "denied" }, 403);
      const rows: Row[] = await rpc("push_due"); const st: number[] = [];
      for (let i = 0; i < rows.length; i += 20) st.push(...await Promise.all(rows.slice(i, i + 20).map((r) => push(r, k).catch((e) => { console.error(e); return 0; }))));
      return out({ sent: st.filter((s) => s >= 200 && s < 300).length, of: rows.length });
    }
    if (!okEnd(b.endpoint)) return out({ error: "endpoint" }, 400);
    if (b.do === "off") { await rpc("push_off", { p_endpoint: b.endpoint }); return out({ ok: true }); }
    if (b.do === "test") {
      const [r] = await rpc("push_get", { p_endpoint: b.endpoint });
      if (!r) return out({ error: "unknown" }, 404);
      return out({ status: await push({ ...r, gap: 1 }, await keys()) });
    }
    if (b.do === "save") {
      if (!/^[\w-]{80,100}$/.test(b.p256dh) || !/^[\w-]{16,40}$/.test(b.auth) || !int(b.at_min, 0, 1439) || typeof b.tz !== "string" || b.tz.length > 60 ||
        !/^\d{4}-\d\d-\d\d$/.test(b.last_day) || !int(b.streak, 0, 100000) || !(b.note == null || /^[A-G][0-8]$/.test(b.note)) || !(b.note_ms == null || int(b.note_ms, 0, 600000))) return out({ error: "fields" }, 400);
      await rpc("push_save", { p_endpoint: b.endpoint, p_p256dh: b.p256dh, p_auth: b.auth, p_at_min: b.at_min, p_tz: b.tz, p_lang: b.lang === "en" ? "en" : "vi",
        p_last_day: b.last_day, p_streak: b.streak, p_note: b.note ?? null, p_note_ms: b.note_ms ?? null });
      return out({ ok: true });
    }
    return out({ error: "do" }, 400);
  } catch (e) { console.error(e); return out({ error: "server" }, 500); }
}
Deno.serve(handle);
