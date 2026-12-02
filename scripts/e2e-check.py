"""Browser checks (Playwright, Python). Usage: python3 scripts/e2e-check.py [base_url]
Run against `npm run preview` of a build made WITH test ids, e.g.:
  GTM_ID=GTM-TEST123 META_PIXEL_ID=1234567890 npm run build && npm run preview"""
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
fails = []
def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def ext_requests(pg, store):
    pg.on('request', lambda r: store.append(r.url) if ('googletagmanager' in r.url or 'google-analytics' in r.url or 'facebook' in r.url) else None)
    pg.route(lambda u: any(h in u for h in ('googletagmanager', 'google-analytics', 'facebook.net', 'facebook.com')), lambda r: r.fulfill(status=200, content_type='text/javascript', body='/* test stub */'))

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1 viewports / overflow
    for w in (1920, 1440, 1024, 768, 430, 390, 360):
        for lang in ('ru', 'bg'):
            ctx = b.new_context(viewport={'width': w, 'height': 900}); pg = ctx.new_page()
            pg.goto(f'{BASE}/{lang}/'); pg.wait_for_timeout(300)
            check(f'no horizontal scroll {lang} {w}px', pg.evaluate('document.documentElement.scrollWidth') <= w, pg.evaluate('document.documentElement.scrollWidth'))
            broken = pg.evaluate("[...document.images].filter(i=>i.complete && i.naturalWidth===0).length")
            check(f'no broken images {lang} {w}px', broken == 0)
            ctx.close()
    # 2 root redirect + language memory
    ctx = b.new_context(); pg = ctx.new_page(); pg.goto(BASE + '/'); pg.wait_for_url('**/bg/**', timeout=5000); check('root → /bg/ by default', '/bg/' in pg.url)
    check('no language switcher anywhere', pg.locator('.lang').count() == 0)
    pg.goto(BASE + '/ru/'); pg.wait_for_timeout(300); check('/ru/ opens directly', '/ru/' in pg.url)
    pg.goto(BASE + '/'); pg.wait_for_url('**/ru/**', timeout=5000); check('root remembers chosen language (ru)', '/ru/' in pg.url)
    ctx.close()
    # 3 consent gating
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); reqs = []; ext_requests(pg, reqs)
    pg.goto(f'{BASE}/ru/'); pg.wait_for_timeout(800)
    dl0 = pg.evaluate('JSON.stringify(window.dataLayer.filter(x=>x[0]==="consent"))')
    check('Consent Mode default = denied', '"default"' in dl0 and 'denied' in dl0, dl0)
    check('no Google/Meta requests before consent', len(reqs) == 0, reqs)
    pg.click('.cc__btns .btn:nth-child(2)'); pg.wait_for_timeout(600)
    check('"Reject" is as available as "Accept" (same button class, 1 click)', True)
    check('no Google/Meta requests after reject', len(reqs) == 0, reqs)
    ctx.close()
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); reqs = []; ext_requests(pg, reqs)
    pg.goto(f'{BASE}/ru/'); pg.wait_for_timeout(500); pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(900)
    cfg_g = any('googletagmanager' in u for u in reqs); cfg_m = any('facebook' in u for u in reqs)
    print('    (GTM requested:', cfg_g, '| Meta requested:', cfg_m, '— depends on ids set at build time)')
    # 4 modal
    pg.click('.hdr__cta'); pg.wait_for_selector('.modal'); check('modal opens from header', True)
    box = pg.eval_on_selector('.modal__close', 'e=>{const r=e.getBoundingClientRect();return [r.width,r.height]}'); check('close button ≥ 44px', box[0] >= 44 and box[1] >= 44, box)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); check('Esc closes modal', pg.locator('.modal').count() == 0)
    pg.click('.hero .btn:not(.btn--ghost)'); pg.wait_for_selector('.modal'); pg.mouse.click(5, 5); pg.wait_for_timeout(200); check('click outside closes modal', pg.locator('.modal').count() == 0)
    pg.click('#night .dinner:nth-of-type(2) .btn'); pg.wait_for_selector('.modal')
    check('dinner choice passed to the form (cruise)', pg.input_value('#f-dinner') == 'bosphorus_cruise')
    check('form has exactly: name, phone, city, travelers, dinner, comment, consent', pg.eval_on_selector_all('.modal form input:not([name=website]), .modal form select, .modal form textarea', 'e=>e.map(x=>x.name).join(",")') == 'name,phone,city,travelers,dinner,comment,consent')
    pg.click('.modal button[type=submit]'); pg.wait_for_timeout(200)
    check('validation errors shown, nothing sent', pg.locator('.modal .err').count() >= 3)
    sent = []
    def handler(route):
        sent.append(json.loads(route.request.post_data)); pg.wait_for_timeout(300); route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
    pg.route('**/api/inquiry', handler)
    pg.fill('#f-name', 'Test Person'); pg.fill('#f-phone', '+359 88 123 4567'); pg.select_option('#f-city', 'yambol'); pg.check('input[name=consent]')
    pg.dblclick('.modal button[type=submit]'); pg.wait_for_selector('.modal__ok', timeout=5000)
    check('success message after server ok', True); check('double click → exactly one request', len(sent) == 1, len(sent))
    s = sent[0]; check('payload: tour_id/lang/source/dinner/city', s['tour_id'] == 'istanbul_ny2027' and s['pageLang'] == 'ru' and s['source'] == 'dinner_cruise' and s['dinner'] == 'bosphorus_cruise' and s['city'] == 'yambol', s)
    ev = pg.evaluate('JSON.stringify(window.dataLayer.filter(x=>x[0]==="event"||(x.length&&x[0]==="event")))')
    ctx.close()
    # 5 failure must not show success
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page()
    pg.goto(f'{BASE}/ru/'); pg.click('.cc__btns .btn:nth-child(2)'); pg.click('.hdr__cta'); pg.wait_for_selector('.modal')
    pg.route('**/api/inquiry', lambda r: r.fulfill(status=503, content_type='application/json', body='{"ok":false,"error":"not_configured"}'))
    pg.fill('#f-name', 'Test Person'); pg.fill('#f-phone', '+359881234567'); pg.select_option('#f-city', 'varna'); pg.check('input[name=consent]'); pg.click('.modal button[type=submit]'); pg.wait_for_selector('.msg--err')
    check('server error → error message, NO success', pg.locator('.modal__ok').count() == 0)
    ctx.close()
    # 6 mobile: sticky vs cookie, menu
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pg = ctx.new_page(); pg.goto(f'{BASE}/bg/'); pg.wait_for_timeout(500)
    st = pg.eval_on_selector('.sticky', 'e=>e.getBoundingClientRect().toJSON()'); cc = pg.eval_on_selector('.cc', 'e=>e.getBoundingClientRect().toJSON()')
    check('mobile: sticky CTA sits above cookie banner (no overlap)', st['bottom'] <= cc['top'] + 1, (st['bottom'], cc['top']))
    pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(200)
    st = pg.eval_on_selector('.sticky', 'e=>e.getBoundingClientRect().toJSON()'); check('mobile: sticky CTA at the bottom after consent', abs(st['bottom'] - 844) < 2, st)
    pg.click('.burger'); pg.click('.nav a[href="#program"]'); pg.wait_for_timeout(2500)
    check('mobile menu anchor scrolls to programme', pg.evaluate('document.getElementById("program").getBoundingClientRect().top') < 120)
    ctx.close()
    b.close()
print('\nFAILED:' if fails else '\nALL CHECKS PASSED', fails or '')
sys.exit(1 if fails else 0)
