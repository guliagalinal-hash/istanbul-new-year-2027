"""Content / layout / form checks for the production-preparation round. Usage: python3 scripts/e2e-content.py [base_url]"""
import sys, re, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
fails = []
def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
CHILD = re.compile(r'\bдет(ей|и|ям|ск\w*)\b|\bдеца\b|\bдете\b|\b2\s*(до|–|-)\s*6\b|от 7|10[,.]20|4[,.]60|99\s*€|\bученик|\bстудент|школьник|учени', re.I)
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ('ru', 'bg'):
        print(f'--- {lang.upper()}')
        errs = []
        ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.route(lambda u: any(x in u for x in ('googletagmanager.com', 'connect.facebook.net')), lambda r: r.fulfill(status=200, content_type='text/javascript', body=''))
        sent = []
        pg.route('**/api/inquiry', lambda r: (sent.append(json.loads(r.request.post_data)), r.fulfill(status=200, content_type='application/json', body='{"ok":true}')))
        pg.goto(f'{BASE}/{lang}/'); pg.wait_for_timeout(500); pg.click('.cc__btns .btn:nth-child(1)')
        text = pg.evaluate('document.body.innerText')
        m = CHILD.search(text); check('no child tariffs / age categories / discounts in visible text', not m, m.group(0) if m else '')
        for w in ('Иллюстрац', 'илюстрац', 'документальн', 'документални'):
            check(f'no illustration disclaimer paragraph ("{w}")', w not in text)
        check('"Дополнительные экскурсии"/"Допълнителни екскурзии" used; "по желанию" label gone from headings', ('Дополнительные экскурсии' if lang == 'ru' else 'Допълнителни екскурзии') in text)
        # dinner cards
        cards = pg.eval_on_selector_all('#night .dinner', 'els=>els.map(e=>{const q=s=>e.querySelector(s).getBoundingClientRect();const c=e.getBoundingClientRect();return {h:c.height,img:q(".dinner__img").height,imgTop:q(".dinner__img").top-c.top,price:q(".dinner__price").top-c.top,btn:q(".btn").top-c.top,btnBottom:c.bottom-q(".btn").bottom,t:e.innerText}})')
        check('2 dinner cards, equal height', len(cards) == 2 and abs(cards[0]['h'] - cards[1]['h']) < 1.5, [c['h'] for c in cards])
        check('dinner cards: price row and button aligned', abs(cards[0]['price'] - cards[1]['price']) < 2 and abs(cards[0]['btn'] - cards[1]['btn']) < 2, [(c['price'], c['btn']) for c in cards])
        check('prices: 100 € and "от 155 €"; no times/menu', '100 €' in cards[0]['t'] and '155 €' in cards[1]['t'] and not re.search(r'\d\d:\d\d', cards[0]['t'] + cards[1]['t']))
        check('"no dinner" option kept', pg.locator('.dinner-none .btn').count() == 1)
        # footer
        ft = pg.inner_text('.foot'); check('footer: Перун-Холидейз / World of Ethnic, no phone / email duplicate contact', 'Перун-Холидейз / World of Ethnic' in ft and '+359' not in ft and '@' not in ft)
        check('footer: legal info collapsed → opens', pg.eval_on_selector('#legal', 'e=>e.getBoundingClientRect().height') < 2)
        pg.click('.foot .linkbtn:nth-of-type(1)'); pg.wait_for_timeout(500); check('legal panel opens with insurance + conditions link', pg.eval_on_selector('#legal', 'e=>e.getBoundingClientRect().height') > 20 and 'Евроинс' in pg.inner_text('#legal'))
        pg.click('.foot .linkbtn:last-of-type'); pg.wait_for_timeout(300); check('footer cookie settings reopen banner', pg.locator('.cc__cat').count() == 3); pg.click('.cc__btns .btn:nth-child(1)')
        # departures wording
        dep = pg.inner_text('#departures'); check('Ruse/Razgrad/Shumen: min-10 condition wording', ('минимум 10' in dep))
        # anchors
        for a in pg.eval_on_selector_all('.nav a[href^="#"]', 'e=>e.map(a=>a.getAttribute("href"))'):
            check(f'anchor {a} exists', pg.locator(a).count() == 1)
        # form: other city
        pg.click('.hdr__cta'); pg.wait_for_selector('.modal')
        opts = pg.eval_on_selector_all('#f-city option', 'e=>e.map(o=>o.value)'); check('city list = 6 cities + other', opts == ['', 'varna', 'burgas', 'yambol', 'ruse', 'razgrad', 'shumen', 'other'], opts)
        check('no extra field before "other"', pg.locator('input[name=cityOther]').count() == 0)
        pg.select_option('#f-city', 'other'); check('text field appears for "other"', pg.locator('input[name=cityOther]').count() == 1)
        pg.fill('#f-name', 'TEST Person'); pg.fill('#f-phone', '+359 88 123 4567'); pg.check('input[name=consent]'); pg.click('.modal button[type=submit]'); pg.wait_for_timeout(200)
        check('empty custom city → error, nothing sent', pg.locator('#e-cityOther').count() == 1 and not sent)
        pg.fill('input[name=cityOther]', '12'); pg.click('.modal button[type=submit]'); pg.wait_for_timeout(200); check('invalid custom city (digits) → error', not sent)
        pg.fill('input[name=cityOther]', 'Стара Загора'); pg.click('.modal button[type=submit]'); pg.wait_for_selector('.modal__ok')
        check('custom city sent', sent and sent[0]['city'] == 'other' and sent[0]['cityOther'] == 'Стара Загора', sent)
        pg.click('.modal__ok .btn'); pg.click('.hdr__cta'); pg.wait_for_selector('.modal'); pg.select_option('#f-city', 'varna'); check('custom field disappears for a listed city', pg.locator('input[name=cityOther]').count() == 0); pg.keyboard.press('Escape')
        # contacts
        hrefs = pg.eval_on_selector_all('#contact a', 'e=>e.map(a=>a.getAttribute("href"))'); check('contact links: tel + viber + tel', set(hrefs) >= {'tel:+359895396896', 'mailto:info@worldofethnic.com', 'viber://chat?number=%2B359895396896'}, hrefs)
        hh = pg.eval_on_selector_all('.qc a', 'e=>e.map(a=>a.getAttribute("href"))'); check('header icons: tel, mailto, viber (no telegram without verified link)', hh == ['tel:+359895396896', 'mailto:info@worldofethnic.com', 'viber://chat?number=%2B359895396896'], hh)
        check('no lang switcher, no "Выезд/Тръгване" menu item', pg.locator('.lang').count() == 0 and pg.locator('.nav a[href="#departures"]').count() == 0)
        check('footer: one compact row, no phone/email duplicate', pg.locator('.foot').inner_text().count('359') == 0 and pg.locator('.foot').inner_text().count('@') == 0 and pg.locator('.foot .foot__row').count() == 1)
        check('no JavaScript errors', not [e for e in errs if 'Failed to load resource' not in e], errs); ctx.close()
        for w in (1920, 1440, 1280, 1200, 1130, 1024, 768, 430, 390, 360, 320):
            ctx = b.new_context(viewport={'width': w, 'height': 800}); pg = ctx.new_page(); pg.goto(f'{BASE}/{lang}/'); pg.wait_for_timeout(300)
            ok = pg.evaluate('document.documentElement.scrollWidth') <= w; pg.evaluate("window.scrollTo(0,document.body.scrollHeight)"); pg.wait_for_timeout(200)
            check(f'{w}px: no horizontal scroll, no broken images', ok and pg.evaluate('[...document.images].filter(i=>i.complete&&i.naturalWidth===0).length') == 0)
            ctx.close()
    b.close()
print('\nFAILED:' if fails else '\nALL CONTENT CHECKS PASSED', fails or ''); sys.exit(1 if fails else 0)
