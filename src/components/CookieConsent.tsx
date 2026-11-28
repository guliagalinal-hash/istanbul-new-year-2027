import { useEffect, useRef, useState } from 'react';
import { useSite, useUi } from '../context';
import { readConsent, saveConsent, initAnalytics, track } from '../analytics';

/** Compact bilingual banner. Accept / reject are equally prominent; settings reachable from the footer at any time. */
export function CookieConsent() {
  const { t, lang } = useSite();
  const { cookiesOpenSignal } = useUi();
  const c = t.cookie;
  const [show, setShow] = useState(false);
  const [panel, setPanel] = useState(false);
  const [an, setAn] = useState(false), [mk, setMk] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    initAnalytics();
    const cur = readConsent();
    if (!cur) setShow(true); else { setAn(cur.analytics); setMk(cur.marketing); }
    track.pageView(lang);
  }, [lang]);
  useEffect(() => { if (cookiesOpenSignal > 0) { const cur = readConsent(); setAn(cur?.analytics ?? false); setMk(cur?.marketing ?? false); setPanel(true); setShow(true); } }, [cookiesOpenSignal]);

  // expose banner height so the sticky mobile button never sits under it
  useEffect(() => {
    const set = () => document.documentElement.style.setProperty('--cc-h', show && box.current ? `${box.current.offsetHeight}px` : '0px');
    set(); window.addEventListener('resize', set); return () => window.removeEventListener('resize', set);
  }, [show, panel]);

  const decide = (a: boolean, m: boolean) => { saveConsent({ analytics: a, marketing: m }); setAn(a); setMk(m); setShow(false); setPanel(false); };
  if (!show) return null;
  return (
    <div className="cc" role="region" aria-label={c.label} ref={box}>
      {!panel ? (
        <>
          <div className="cc__text"><strong>{c.title}</strong><p>{c.text}</p></div>
          <div className="cc__btns">
            <button type="button" className="btn btn--sm" onClick={() => decide(true, true)}>{c.acceptAll}</button>
            <button type="button" className="btn btn--sm" onClick={() => decide(false, false)}>{c.reject}</button>
            <button type="button" className="btn btn--sm btn--ghost-dark" onClick={() => setPanel(true)}>{c.settings}</button>
          </div>
        </>
      ) : (
        <>
          <div className="cc__cats">
            <label className="cc__cat"><input type="checkbox" checked disabled /><span><strong>{c.cats.necessary.name}</strong>{c.cats.necessary.text}</span></label>
            <label className="cc__cat"><input type="checkbox" checked={an} onChange={(e) => setAn(e.target.checked)} /><span><strong>{c.cats.analytics.name}</strong>{c.cats.analytics.text}</span></label>
            <label className="cc__cat"><input type="checkbox" checked={mk} onChange={(e) => setMk(e.target.checked)} /><span><strong>{c.cats.marketing.name}</strong>{c.cats.marketing.text}</span></label>
          </div>
          <div className="cc__btns">
            <button type="button" className="btn btn--sm" onClick={() => decide(an, mk)}>{c.save}</button>
            <button type="button" className="btn btn--sm" onClick={() => decide(true, true)}>{c.acceptAll}</button>
            <button type="button" className="btn btn--sm" onClick={() => decide(false, false)}>{c.reject}</button>
            <button type="button" className="btn btn--sm btn--ghost-dark" onClick={() => { setPanel(false); if (readConsent()) setShow(false); }}>{c.back}</button>
          </div>
        </>
      )}
    </div>
  );
}
