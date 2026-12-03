"""Analytics / consent / event checks with stubbed Google & Meta scripts (nothing is sent to real GA4/Meta).
Usage: npm run build && npm run preview &  then  python3 scripts/e2e-analytics.py [base_url]"""
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
fails = []
def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def page(b, url, w=1280, h=900):
    ctx = b.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); reqs = []
    pg.on('request', lambda r: reqs.append(r.url) if any(x in r.url for x in ('googletagmanager', 'google-analytics', 'facebook', 'doubleclick')) else None)
    pg.route(lambda u: any(x in u for x in ('googletagmanager.com', 'google-analytics.com', 'connect.facebook.net')), lambda r: r.fulfill(status=200, content_type='text/javascript', body=FB if 'facebook' in r.request.url else '/* stub */'))
    pg.route('**/api/inquiry', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
    pg.goto(url); pg.wait_for_timeout(600)
    return ctx, pg, reqs
# Mimics the real fbevents.js: drains the stub queue and sets callMethod. Calls that stay in fbq.queue (never processed) are NOT visible in __fbcalls.
FB = "(function(){var f=window.fbq,L=window.__fbcalls=[];var q=f.queue.slice();f.queue=[];f.callMethod=function(){L.push(Array.prototype.slice.call(arguments))};q.forEach(function(a){f.callMethod.apply(f,a)})})();"
ga = lambda reqs: [u for u in reqs if 'googletagmanager.com/gtag/js' in u]
gtm = lambda reqs: [u for u in reqs if 'gtm.js' in u]
fb = lambda reqs: [u for u in reqs if 'connect.facebook.net' in u]
events = lambda pg: pg.evaluate('window.dataLayer.filter(x=>x[0]==="event").map(x=>({n:x[1],p:x[2]}))')
meta = lambda pg: pg.evaluate('(window.__fbcalls||[]).filter(a=>a[0]==="track"||a[0]==="trackCustom").map(a=>({n:a[1],p:a[2],o:a[3]}))')
fbq_stuck = lambda pg: pg.evaluate('(window.fbq&&window.fbq.queue||[]).length')
def fill_submit(pg, name='TEST Person'):
    pg.fill('#f-name', name); pg.fill('#f-phone', '+359 88 123 4567'); pg.select_option('#f-city', 'varna'); pg.check('input[name=consent]'); pg.click('.modal button[type=submit]')
    try: pg.wait_for_selector('.modal__ok', timeout=5000)
    except Exception: print('    MODAL:', pg.inner_text('.modal')[:400].replace(chr(10),' | ')); raise

with sync_playwright() as p:
    b = p.chromium.launch()
    print('1 first visit'); ctx, pg, reqs = page(b, BASE + '/bg/?utm_source=fbads&utm_medium=paid&utm_campaign=ist&utm_content=a&utm_term=b')
    check('Consent Mode default denied (analytics, ads, user data, personalization)', pg.evaluate('(()=>{const d=window.dataLayer.find(a=>a[0]==="consent"&&a[1]==="default");return !!d&&["ad_storage","analytics_storage","ad_user_data","ad_personalization"].every(k=>d[2][k]==="denied")})()'))
    check('no GA/GTM/Meta requests', not reqs, reqs); check('UTM not written to sessionStorage before consent', pg.evaluate('sessionStorage.getItem("woe_ist_utm")') is None)
    # lead without consent decision still works (form not blocked)
    pg.click('.hdr__cta'); fill_submit(pg); check('lead submitted while consent undecided; still no analytics requests', not reqs, reqs); ctx.close()

    print('2 accept all'); ctx, pg, reqs = page(b, BASE + '/ru/?utm_source=fbads&utm_medium=paid&utm_campaign=ist&utm_content=a&utm_term=b')
    pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(700)
    check('gtag.js for G-SW76R8YGJQ loaded', any('id=G-SW76R8YGJQ' in u for u in ga(reqs)), reqs); check('no GTM container loaded (no duplicates)', not gtm(reqs)); check('Meta fbevents loaded', bool(fb(reqs)))
    check('pixel id initialised: 2341022143400167', pg.evaluate('(window.__fbcalls||[]).some(a=>a[0]==="init"&&a[1]==="2341022143400167")'))
    check('GA4 config uses send_page_view:false (no auto page_view duplicate)', pg.evaluate('window.dataLayer.some(a=>a[0]==="config"&&a[1]==="G-SW76R8YGJQ"&&a[2].send_page_view===false)'))
    pg.evaluate("document.querySelector('#price').scrollIntoView()"); pg.wait_for_timeout(600)
    pg.click('#program .more'); pg.wait_for_timeout(200)
    pg.click('#night .dinner:nth-of-type(1) .btn'); pg.wait_for_selector('.modal'); pg.fill('#f-name', 'x'); pg.fill('#f-comment', 'y'); pg.keyboard.press('Escape')
    pg.click('#night .dinner:nth-of-type(2) .btn'); pg.wait_for_selector('.modal'); pg.fill('#f-name', 'a'); pg.keyboard.press('Escape')
    pg.click('.hdr__cta'); pg.wait_for_selector('.modal'); fill_submit(pg)
    ev = events(pg); names = [e['n'] for e in ev]; print('    events:', names)
    check('page_view once', names.count('page_view') == 1); check('view_tour once', names.count('view_tour') == 1)
    check('open_form ×3 with source_section', [e['p']['source_section'] for e in ev if e['n'] == 'open_form'] == ['dinner_restaurant', 'dinner_cruise', 'header'])
    check('form_start once per form opening (×3)', names.count('form_start') == 3)
    check('select_new_year_dinner gar_gazino & bosphorus_cruise', [e['p']['dinner_option'] for e in ev if e['n'] == 'select_new_year_dinner'] == ['gar_gazino', 'bosphorus_cruise'])
    check('expand_itinerary day 1', any(e['n'] == 'expand_itinerary' and e['p']['day_number'] == 1 for e in ev))
    check('form_submit ×1, generate_lead ×1, no form_error', names.count('form_submit') == 1 and names.count('generate_lead') == 1 and names.count('form_error') == 0)
    lead = [e for e in ev if e['n'] == 'generate_lead'][0]['p']
    check('lead params: tour_id, language, page_location, source_section, UTM', lead['tour_id'] == 'istanbul_ny2027' and lead['language'] == 'ru' and lead['page_location'].endswith('/ru/') and lead['source_section'] == 'header' and lead['utm_source'] == 'fbads' and lead['utm_term'] == 'b', lead)
    check('every event has tour_id/language/page_location', all(e['p'].get('tour_id') == 'istanbul_ny2027' and e['p'].get('language') == 'ru' and e['p'].get('page_location') and '?' not in e['p']['page_location'] for e in ev))
    blob = json.dumps(ev) + json.dumps(meta(pg)); check('no personal data in GA4/Meta payloads', not any(s in blob for s in ('TEST Person', '123 4567', '88 123', '"y"')))
    pg.click('.modal__ok .btn'); pg.evaluate("document.querySelector('#contact').scrollIntoView()")
    pg.click('#contact .contact__btns a:nth-child(1)', no_wait_after=True) if False else None
    pg.evaluate("document.querySelectorAll('#contact a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()))")
    pg.click('#contact .contact__btns a:nth-child(1)'); pg.click('#contact .contact__btns a:nth-child(2)'); pg.click('#contact a[href^=mailto]')
    ev = events(pg); cl = [(e['n'], e['p']['source_section']) for e in ev if e['n'].startswith('click_')]; print('    clicks:', cl)
    check('click_phone/click_viber in the contacts block (footer no longer duplicates contacts)', cl == [('click_phone', 'contacts'), ('click_viber', 'contacts'), ('click_email', 'contacts')], cl)
    mn = [m['n'] for m in meta(pg)]; print('    meta:', mn)
    check('Meta: PageView, ViewContent, Contact×3, Lead×1', mn.count('PageView') == 1 and mn.count('ViewContent') == 1 and mn.count('Contact') == 3 and mn.count('Lead') == 1, mn)
    check('Meta Contact for phone, viber, email (contact_method)', [m['p'].get('contact_method') for m in meta(pg) if m['n'] == 'Contact'] == ['phone', 'viber', 'email'])
    check('Meta Lead sent AFTER page load, processed (not stuck in fbq queue), eventID = lead:<submissionId>', fbq_stuck(pg) == 0 and any(m['n'] == 'Lead' and str((m.get('o') or {}).get('eventID', '')).startswith('lead:') and m['p'].get('content_ids') == ['istanbul_ny2027'] for m in meta(pg)))
    check('Meta events carry tour_id', all(m['p'].get('tour_id') == 'istanbul_ny2027' for m in meta(pg)))
    check('no language switcher in header', pg.locator('.lang').count() == 0)
    check('UTM persisted in sessionStorage after consent', 'fbads' in (pg.evaluate('sessionStorage.getItem("woe_ist_utm")') or ''))
    # header quick-contact icons are tracked (section=header)
    pg.evaluate("document.querySelectorAll('.qc a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()))")
    for i in (1, 2, 3): pg.click(f'.qc a:nth-child({i})')
    hc = [(e['n'], e['p']['source_section']) for e in events(pg) if e['p'].get('source_section') == 'header' and e['n'].startswith('click_')]
    check('header icons track click_phone/click_email/click_viber', hc == [('click_phone', 'header'), ('click_email', 'header'), ('click_viber', 'header')], hc)
    pg.evaluate("document.querySelectorAll('#contact a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()))")
    pg.click('#contact a[href^=mailto]')
    check('contact block email tracked', ('click_email', 'contacts') in [(e['n'], e['p']['source_section']) for e in events(pg) if e['p'].get('source_section')])
    ctx.close()

    print('3 reject all'); ctx, pg, reqs = page(b, BASE + '/ru/'); pg.click('.cc__btns .btn:nth-child(2)'); pg.wait_for_timeout(600)
    check('no GA/Meta requests after reject', not reqs, reqs)
    pg.click('.hdr__cta'); fill_submit(pg); check('lead works after reject, no events sent', not reqs and not events(pg), (reqs, events(pg)))
    # 4 change consent later
    print('4 change consent'); pg.click('.modal__ok .btn'); pg.click('.foot .linkbtn:last-of-type'); pg.wait_for_selector('.cc__cat')
    pg.check('.cc__cat:nth-child(2) input'); pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(700)
    check('analytics-only: GA loaded, Meta NOT loaded', bool(ga(reqs)) and not fb(reqs), reqs)
    check('consent update: analytics granted, ads denied', pg.evaluate('window.dataLayer.filter(a=>a[0]==="consent"&&a[1]==="update").pop()[2].analytics_storage')=='granted' and pg.evaluate('window.dataLayer.filter(a=>a[0]==="consent"&&a[1]==="update").pop()[2].ad_storage')=='denied')
    pg.click('.foot .linkbtn:last-of-type'); pg.check('.cc__cat:nth-child(3) input'); pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(700)
    check('marketing granted later → Meta loaded', bool(fb(reqs)))
    pg.click('.foot .linkbtn:last-of-type'); pg.uncheck('.cc__cat:nth-child(2) input'); pg.uncheck('.cc__cat:nth-child(3) input'); pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(300)
    check('revoked → consent update denied + Meta consent revoke', pg.evaluate('window.dataLayer.filter(a=>a[0]==="consent"&&a[1]==="update").pop()[2].analytics_storage')=='denied' and pg.evaluate('(window.__fbcalls||[]).filter(a=>a[0]==="consent").pop()[1]')=='revoke')
    n0 = len(events(pg)); pg.click('.hdr__cta'); pg.wait_for_selector('.modal'); pg.keyboard.press('Escape'); check('no events after revoke', len(events(pg)) == n0); ctx.close()

    print('5 server error: no Lead, data kept, retry'); ctx, pg, reqs = page(b, BASE + '/bg/'); pg.click('.cc__btns .btn:nth-child(1)'); pg.wait_for_timeout(500)
    calls = []
    def h(route):
        calls.append(1); route.fulfill(status=502 if len(calls) == 1 else 200, content_type='application/json', body='{"ok":false}' if len(calls) == 1 else '{"ok":true}')
    pg.unroute('**/api/inquiry'); pg.route('**/api/inquiry', h)
    pg.click('.hdr__cta'); pg.fill('#f-name', 'Retry Person'); pg.fill('#f-phone', '+359 88 123 4567'); pg.select_option('#f-city', 'ruse'); pg.check('input[name=consent]'); pg.click('.modal button[type=submit]'); pg.wait_for_selector('.msg--err')
    ev = [e['n'] for e in events(pg)]; check('error: form_error sent, NO generate_lead / Lead', 'form_error' in ev and 'generate_lead' not in ev and 'Lead' not in [m['n'] for m in meta(pg)])
    check('entered data preserved after error', pg.input_value('#f-name') == 'Retry Person' and pg.input_value('#f-city') == 'ruse')
    pg.click('.modal button[type=submit]'); pg.wait_for_selector('.modal__ok'); ev = [e['n'] for e in events(pg)]
    check('retry succeeds → one generate_lead', ev.count('generate_lead') == 1 and ev.count('form_submit') == 2); ctx.close()
    b.close()
print('\nFAILED:' if fails else '\nALL ANALYTICS CHECKS PASSED', fails or ''); sys.exit(1 if fails else 0)
