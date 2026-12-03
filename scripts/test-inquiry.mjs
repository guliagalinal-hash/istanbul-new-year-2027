// Offline tests for functions/api/inquiry.ts with a mocked Google Apps Script (nothing is ever sent).
// Usage: npm run test:inquiry
import * as esbuild from 'esbuild';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

await esbuild.build({ entryPoints: ['functions/api/inquiry.ts'], bundle: true, format: 'esm', platform: 'neutral', outfile: '.build/inquiry.mjs', logLevel: 'error' });
const fn = await import(pathToFileURL(process.cwd() + '/.build/inquiry.mjs').href);

const SCRIPT = 'https://script.google.com/macros/s/TEST_ID/exec';
const ENV = { GOOGLE_SCRIPT_URL: SCRIPT, GOOGLE_SCRIPT_TOKEN: 'test-secret-token' };
let calls = [], mode = 'ok';
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  if (mode === 'throw') throw new Error('network');
  if (mode === 'ok') return new Response(JSON.stringify({ ok: true }), { status: 200 });
  if (mode === 'success') return new Response(JSON.stringify({ success: true }), { status: 200 });
  if (mode === 'notok') return new Response(JSON.stringify({ ok: false, error: 'bad token' }), { status: 200 });
  if (mode === 'status') return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
  if (mode === 'result') return new Response(JSON.stringify({ result: 'success', row: 5 }), { status: 200 });
  if (mode === 'text') return new Response('OK', { status: 200 });
  if (mode === 'staterr') return new Response(JSON.stringify({ status: 'error' }), { status: 200 });
  if (mode === 'html') return new Response('<html>Sign in</html>', { status: 200 });
  if (mode === '500') return new Response('err', { status: 500 });
  throw new Error('unexpected mode');
};
const logs = []; for (const k of ['log', 'error', 'warn', 'info']) console[k] = (...a) => logs.push(a.join(' '));

let ipN = 0;
const body = (o = {}) => ({ tour_id: 'istanbul_ny2027', pageLang: 'ru', name: 'Ivan Petrov', phone: '+359 88 123 4567', city: 'varna', travelers: 2, dinner: 'bosphorus_cruise',
  comment: 'Hello', consent: true, source: 'hero', utm: { utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'ist_test', junk: 'x' },
  clientTime: '2026-11-28T10:00:00.000Z', pageUrl: 'https://site.test/bg/', submissionId: 'sub-' + Math.random().toString(36).slice(2) + '-xx', website: '', ...o });
const post = (b, { env = ENV, ip = '10.0.0.' + ++ipN, origin = 'https://site.test', headers = {} } = {}) =>
  fn.onRequestPost({ env: { ...env }, request: new Request('https://site.test/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip, ...headers }, body: typeof b === 'string' ? b : JSON.stringify(b) }) });
const sc = () => calls.filter((c) => c.url.startsWith('https://script.google.com'));
let passed = 0; const ok = (n) => { passed++; process.stdout.write(`  ✓ ${n}\n`); };
const reset = () => { calls = []; mode = 'ok'; };

reset(); assert.equal((await fn.onRequest()).status, 405); ok('non-POST → 405');
reset(); assert.equal((await post(body(), { origin: 'https://evil.test' })).status, 403); ok('foreign Origin → 403');
reset(); { const r = await post(body(), { env: { ...ENV, GOOGLE_SCRIPT_URL: undefined } }); assert.equal(r.status, 503); assert.equal(calls.length, 0); } ok('missing script URL → 503, no false success');
reset(); assert.equal((await post(body(), { env: { ...ENV, GOOGLE_SCRIPT_TOKEN: '' } })).status, 503); ok('missing token → 503');
reset(); { const r = await post(body(), { env: { ...ENV, GOOGLE_SCRIPT_URL: 'https://evil.example/exec' } }); assert.equal(r.status, 502); assert.equal(calls.length, 0); } ok('non-Google script host is refused (token never leaves)');
reset(); { const r = await post(body(), { env: { ...ENV, GOOGLE_SCRIPT_URL: 'http://script.google.com/macros/s/x/exec' } }); assert.equal(r.status, 502); assert.equal(calls.length, 0); } ok('http (non-TLS) script URL is refused');

for (const [label, b, field] of [
  ['bad JSON', '{oops', undefined], ['wrong tour', body({ tour_id: 'x' }), 'tour_id'], ['short name', body({ name: 'A' }), 'name'],
  ['no consent', body({ consent: false }), 'consent'], ['bad phone', body({ phone: 'abc' }), 'phone'], ['empty phone', body({ phone: '' }), 'phone'],
  ['too short phone', body({ phone: '123' }), 'phone'], ['bad city', body({ city: 'sofia' }), 'city'], ['no city', body({ city: '' }), 'city'],
  ['travelers 0', body({ travelers: 0 }), 'travelers'], ['travelers 51', body({ travelers: 51 }), 'travelers'], ['travelers 1.5', body({ travelers: 1.5 }), 'travelers'],
  ['bad dinner', body({ dinner: 'steak' }), 'dinner'], ['bad lang', body({ pageLang: 'en' }), 'pageLang'], ['bad source', body({ source: 'x' }), 'source'],
  ['honeypot', body({ website: 'http://spam' }), 'website'], ['bad submissionId', body({ submissionId: 'x' }), 'submissionId'],
]) { reset(); const r = await post(b); assert.equal(r.status, 400, label); if (field) assert.equal((await r.json()).field, field, label); assert.equal(calls.length, 0, label + ' must not call the script'); }
ok('17 invalid inputs → 400, script never called');
reset(); assert.equal((await post(body({ comment: '', dinner: undefined }))).status, 200); ok('comment and dinner are optional (dinner defaults to undecided)');
reset(); assert.equal((await post('x'.repeat(9000))).status, 413); ok('oversized body → 413');
reset(); assert.equal((await post(JSON.stringify(body()), { headers: { 'Content-Type': 'text/plain' } })).status, 415); ok('wrong content type → 415');

reset(); {
  const r = await post(body({ name: '=HYPERLINK("http://x","y")', comment: '@SUM(1)' }));
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
  assert.equal(sc().length, 1);
  const p = JSON.parse(sc()[0].init.body);
  assert.equal(p.token, 'test-secret-token'); assert.equal(p.tour_id, 'istanbul_ny2027'); assert.equal(p.language, 'ru');
  assert.equal(p.departure_city, 'varna'); assert.equal(p.travelers, 2); assert.equal(p.dinner, 'bosphorus_cruise'); assert.equal(p.source, 'hero');
  assert.equal(p.utm_source, 'facebook'); assert.equal(p.utm_campaign, 'ist_test'); assert.equal(p.junk, undefined);
  assert.match(p.submitted_at, /^\d{4}-\d\d-\d\dT/); assert.equal(p.client_time, '2026-11-28T10:00:00.000Z');
  assert.ok(p.name.startsWith("'=") && p.comment.startsWith("'@"), 'formula injection neutralised');
  assert.ok(!('email' in p), 'no e-mail field');
  assert.equal(p.request_type, 'LEAD'); assert.equal(p.sheet, 'istanbul_ny2027'); assert.match(p.tour_name, /Стамбул/); assert.equal(p.page_url, 'https://site.test/bg/'); assert.equal(p.source_section, 'hero');
} ok('success: payload fields (tour_id, language, form data, source, UTM, timestamps), formula-injection guard');
reset(); { await post(body({ name: 'TEST Ivan' })); assert.equal(JSON.parse(sc()[0].init.body).request_type, 'TEST'); } ok('name starting with TEST → request_type TEST');
reset(); { await post(body({ pageUrl: 'javascript:alert(1)' })); assert.equal(JSON.parse(sc()[0].init.body).page_url, ''); } ok('unsafe pageUrl is dropped');
for (const src of ['header','hero','dinner_restaurant','dinner_cruise','no_dinner','price','extras','contacts','mobile_sticky']) { reset(); assert.equal((await post(body({ source: src }))).status, 200, src); }
ok('all 9 form sources accepted'); for (const d of ['undecided','gar_gazino','bosphorus_cruise','no_dinner']) { reset(); assert.equal((await post(body({ dinner: d }))).status, 200, d); } ok('all 4 dinner options accepted');
reset(); assert.equal((await post(body({ source: 'night_cruise' }))).status, 400); assert.equal((await post(body({ dinner: 'cruise' }))).status, 400); ok('old identifiers (night_cruise / cruise) rejected');
reset(); { const r = await post(body({ city: 'other', cityOther: "Stara  Zagora" })); assert.equal(r.status, 200); const p = JSON.parse(sc()[0].init.body); assert.equal(p.departure_city, 'Stara Zagora'); assert.equal(p.departure_city_type, 'other'); assert.equal(p.departure_city_custom, 'Stara Zagora'); } ok('"Other city": custom city goes to departure_city (Sheets/e-mail) + type/custom fields');
reset(); { const r = await post(body({ city: 'other', cityOther: 'Стара Загора' })); assert.equal(r.status, 200); assert.equal(JSON.parse(sc()[0].init.body).departure_city, 'Стара Загора'); } ok('Cyrillic custom city accepted');
for (const bad of ['', ' ', 'A', '12345', '<script>', '=cmd|x']) { reset(); const r = await post(body({ city: 'other', cityOther: bad })); assert.equal(r.status, 400, JSON.stringify(bad)); assert.equal((await r.json()).field, 'cityOther'); assert.equal(calls.length, 0); }
ok('city "other" without a valid custom city → 400 (6 bad values)');
reset(); { await post(body({ city: 'ruse', cityOther: 'Sofia' })); const p = JSON.parse(sc()[0].init.body); assert.equal(p.departure_city, 'ruse'); assert.equal(p.departure_city_custom, ''); } ok('cityOther ignored when a listed city is chosen');
reset(); mode = 'success'; assert.equal((await post(body())).status, 200); ok('script answering {success:true} is accepted');

for (const m of ['notok', 'html', '500', 'throw', 'staterr']) { reset(); mode = m; const r = await post(body()); assert.equal(r.status, 502, m); assert.equal((await r.json()).ok, false, m); }
ok('script not-ok / HTML / HTTP 500 / network error → 502 ok:false (never a false success)');

reset(); { const b = body(); const a = await post(b); const c = await post(b); assert.equal(a.status, 200); assert.equal(c.status, 200); assert.equal((await c.json()).duplicate, true); assert.equal(sc().length, 1); } ok('same submissionId twice → one delivery');
for (const m of ['status', 'result', 'text']) { reset(); mode = m; const r = await post(body()); assert.equal(r.status, 200, m); } ok('compatible Apps Script answers ({status|result:success}, plain OK) are accepted');
reset(); { const b = body(); mode = 'notok'; assert.equal((await post(b)).status, 502); mode = 'ok'; assert.equal((await post(b)).status, 200); assert.equal(sc().length, 2); } ok('failed delivery releases the lock → retry works');
reset(); { const ip = '9.9.9.9'; let last; for (let i = 0; i < 6; i++) last = await post(body(), { ip }); assert.equal(last.status, 429); assert.ok(last.headers.get('Retry-After')); assert.equal(sc().length, 5); } ok('6th request from one IP within an hour → 429');

const all = logs.join('\n');
assert.ok(!all.includes('test-secret-token') && !all.includes('Ivan') && !all.includes('+359 88'), 'logs contain no secrets or personal data'); ok('logs contain no token / personal data');
console.log(`\n${passed} test groups passed`);
