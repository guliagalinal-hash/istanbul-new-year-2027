// Cloudflare Pages Function: POST /api/inquiry
// Validates the single inquiry form and forwards it to the existing Google Apps Script web app
// (same delivery mechanism as the Plovdiv landing: sendGoogle with GOOGLE_SCRIPT_URL / GOOGLE_SCRIPT_TOKEN).
// No Brevo, no CRM. Success is reported ONLY when the script answers {ok:true} (or {success:true}).
//
// Secrets live ONLY in Cloudflare environment variables:
//   GOOGLE_SCRIPT_URL (https://script.google.com/macros/s/.../exec), GOOGLE_SCRIPT_TOKEN
// Optional: INQUIRY_KV (KV binding: rate limit + duplicate protection across instances), ALLOWED_ORIGINS (comma-separated extra origins).

interface KV { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>; delete(k: string): Promise<void> }
export interface Env { GOOGLE_SCRIPT_URL?: string; GOOGLE_SCRIPT_TOKEN?: string; INQUIRY_KV?: KV; ALLOWED_ORIGINS?: string }
interface Ctx { request: Request; env: Env }

const MAX_BODY = 8_000, RATE_LIMIT = 5, RATE_WINDOW_S = 3600;
const PHONE_RE = /^\+?[\d\s().-]{6,25}$/;
const CITIES = ['varna', 'burgas', 'yambol', 'ruse', 'razgrad', 'shumen', 'other'];
const CITY_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]{1,59}$/u;
const DINNERS = ['undecided', 'gar_gazino', 'bosphorus_cruise', 'no_dinner'];
const SOURCES = ['header', 'hero', 'dinner_restaurant', 'dinner_cruise', 'no_dinner', 'price', 'extras', 'contacts', 'mobile_sticky'];
const TOUR_ID = 'istanbul_ny2027';
const TOUR_NAME = 'Новый год 2027 в Стамбуле / Нова година 2027 в Истанбул (автобусный тур 30.12.2026–02.01.2027)';

const json = (status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

const mem = new Map<string, { v: string; exp: number }>();
const store = {
  async get(env: Env, k: string) { if (env.INQUIRY_KV) return env.INQUIRY_KV.get(k); const e = mem.get(k); if (!e) return null; if (e.exp < Date.now()) { mem.delete(k); return null; } return e.v; },
  async put(env: Env, k: string, v: string, ttl: number) { if (env.INQUIRY_KV) return env.INQUIRY_KV.put(k, v, { expirationTtl: Math.max(60, ttl) }); mem.set(k, { v, exp: Date.now() + ttl * 1000 }); },
  async del(env: Env, k: string) { if (env.INQUIRY_KV) return env.INQUIRY_KV.delete(k); mem.delete(k); },
};
async function sha256Hex(s: string) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '');
// Spreadsheet formula-injection guard: cells starting with = + - @ are prefixed with an apostrophe.
const cell = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s);

export interface Inquiry {
  tour_id: string; pageLang: 'ru' | 'bg'; name: string; phone: string; city: string; cityOther: string; travelers: number; dinner: string;
  comment: string; source: string; utm: Record<string, string>; clientTime: string; submissionId: string; pageUrl: string; isTest: boolean;
}
export function parse(raw: unknown): { ok: true; d: Inquiry } | { ok: false; field: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, field: 'body' };
  const r = raw as Record<string, unknown>;
  if (clean(r.website, 50)) return { ok: false, field: 'website' };                 // honeypot
  if (r.tour_id !== TOUR_ID) return { ok: false, field: 'tour_id' };
  const name = clean(r.name, 100); if (name.length < 2) return { ok: false, field: 'name' };
  const phone = clean(r.phone, 25); const digits = phone.replace(/\D/g, '');
  if (!PHONE_RE.test(phone) || digits.length < 6 || digits.length > 15) return { ok: false, field: 'phone' };
  const city = clean(r.city, 20); if (!CITIES.includes(city)) return { ok: false, field: 'city' };
  const cityOther = city === 'other' ? clean(r.cityOther, 60).replace(/\s+/g, ' ') : '';
  if (city === 'other' && !CITY_RE.test(cityOther)) return { ok: false, field: 'cityOther' };
  const travelers = Number(r.travelers); if (!Number.isInteger(travelers) || travelers < 1 || travelers > 50) return { ok: false, field: 'travelers' };
  const dinner = clean(r.dinner, 20) || 'undecided'; if (!DINNERS.includes(dinner)) return { ok: false, field: 'dinner' };
  const comment = clean(r.comment, 1000);
  if (r.consent !== true) return { ok: false, field: 'consent' };
  if (r.pageLang !== 'ru' && r.pageLang !== 'bg') return { ok: false, field: 'pageLang' };
  const source = clean(r.source, 30); if (!SOURCES.includes(source)) return { ok: false, field: 'source' };
  const submissionId = clean(r.submissionId, 64); if (!/^[A-Za-z0-9-]{8,64}$/.test(submissionId)) return { ok: false, field: 'submissionId' };
  const utm: Record<string, string> = {};
  if (r.utm && typeof r.utm === 'object') for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) { const v = clean((r.utm as Record<string, unknown>)[k], 120); if (v) utm[k] = v; }
  const pageUrl = (() => { try { const u = new URL(clean(r.pageUrl, 300)); return u.protocol === 'https:' || u.hostname === 'localhost' ? u.origin + u.pathname : ''; } catch { return ''; } })();
  const isTest = /^\s*test\b/i.test(name);   // test leads: name starts with "TEST"
  const t = Date.parse(clean(r.clientTime, 40));
  const clientTime = Number.isFinite(t) ? new Date(t).toISOString() : '';
  return { ok: true, d: { tour_id: TOUR_ID, pageLang: r.pageLang, name, phone, city, cityOther, travelers, dinner, comment, source, utm, clientTime, submissionId, pageUrl, isTest } };
}

async function sendGoogle(env: Env, d: Inquiry, when: Date): Promise<boolean> {
  let url: URL; try { url = new URL(env.GOOGLE_SCRIPT_URL!); } catch { console.error('inquiry_error', 'bad_script_url'); return false; }
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') { console.error('inquiry_error', 'script_host_not_allowed'); return false; }
  const payload = {
    token: env.GOOGLE_SCRIPT_TOKEN, request_type: d.isTest ? 'TEST' : 'LEAD', sheet: 'istanbul_ny2027', tour_name: TOUR_NAME, tour_id: d.tour_id, language: d.pageLang, submitted_at: when.toISOString(), client_time: d.clientTime,
    name: cell(d.name), phone: cell(d.phone), departure_city: d.city === 'other' ? cell(d.cityOther) : d.city, departure_city_type: d.city === 'other' ? 'other' : 'list', departure_city_custom: d.city === 'other' ? cell(d.cityOther) : '', travelers: d.travelers, dinner: d.dinner, comment: cell(d.comment),
    source: d.source, source_section: d.source, page_url: d.pageUrl, ...d.utm, submission_id: d.submissionId,
  };
  try {
    const res = await fetch(url.toString(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), redirect: 'follow' });
    if (!res.ok) { console.error('inquiry_error', 'script_status', res.status); return false; }
    const raw = await res.text();
    let data: Record<string, unknown> | null = null; try { const j = JSON.parse(raw); data = j && typeof j === 'object' ? j as Record<string, unknown> : null; } catch { /* not JSON */ }
    const yes = (v: unknown) => v === true || (typeof v === 'string' && ['ok', 'success', 'true'].includes(v.trim().toLowerCase()));
    // Accepts the common Apps Script answers ({ok:true} / {success:true} / {status|result:'ok'|'success'} / plain "ok"); explicit errors never pass.
    const failed = !!data && (data.ok === false || data.success === false || (typeof data.error === 'string' && data.error !== '') || ['error', 'fail', 'failed'].includes(String(data.status ?? data.result ?? '').toLowerCase()));
    const ok = !failed && (data ? yes(data.ok) || yes(data.success) || yes(data.status) || yes(data.result) : yes(raw));
    if (!ok) console.error('inquiry_error', 'script_not_ok', data ? 'json' : (/^\s*<(!doctype|html)/i.test(raw) ? 'html_page' : 'text'));
    return ok;
  } catch { console.error('inquiry_error', 'script_unreachable'); return false; }
}

export const onRequestPost = async ({ request, env }: Ctx): Promise<Response> => {
  const origin = request.headers.get('Origin');
  const allowed = new Set([new URL(request.url).origin, ...(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)]);
  if (origin ? !allowed.has(origin) : request.headers.get('Sec-Fetch-Site') !== 'same-origin') return json(403, { ok: false, error: 'forbidden' });
  if (!env.GOOGLE_SCRIPT_URL || !env.GOOGLE_SCRIPT_TOKEN) { console.error('inquiry_error', 'not_configured'); return json(503, { ok: false, error: 'not_configured' }); }
  if (!(request.headers.get('Content-Type') ?? '').toLowerCase().includes('application/json')) return json(415, { ok: false, error: 'unsupported_media_type' });
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY) return json(413, { ok: false, error: 'too_large' });
  const text = await request.text(); if (text.length > MAX_BODY) return json(413, { ok: false, error: 'too_large' });
  let raw: unknown; try { raw = JSON.parse(text); } catch { return json(400, { ok: false, error: 'invalid_json' }); }
  const p = parse(raw); if (!p.ok) return json(400, { ok: false, error: 'invalid', field: p.field });
  const d = p.d;

  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  const ipKey = await sha256Hex(`${ip}|${env.GOOGLE_SCRIPT_TOKEN}`);                 // raw IP is never stored
  const rl = `rl:${ipKey.slice(0, 32)}:${Math.floor(Date.now() / (RATE_WINDOW_S * 1000))}`;
  const used = Number((await store.get(env, rl)) ?? 0);
  if (used >= RATE_LIMIT) return json(429, { ok: false, error: 'rate_limited' }, { 'Retry-After': String(RATE_WINDOW_S) });
  await store.put(env, rl, String(used + 1), RATE_WINDOW_S + 60);

  const sub = `sub:${d.submissionId}`; const prev = await store.get(env, sub);
  if (prev === 'done') return json(200, { ok: true, duplicate: true });
  if (prev === 'pending') return json(409, { ok: false, error: 'in_progress' });
  await store.put(env, sub, 'pending', 600);

  if (!(await sendGoogle(env, d, new Date()))) { await store.del(env, sub); return json(502, { ok: false, error: 'send_failed' }); }
  await store.put(env, sub, 'done', 86400);
  return json(200, { ok: true });
};
export const onRequest = async (): Promise<Response> => json(405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
