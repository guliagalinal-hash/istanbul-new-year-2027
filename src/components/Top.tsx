import { useEffect, useState } from 'react';
import { useSite, useUi } from '../context';
import { Pic } from './Pic';
import { track } from '../analytics';

const LS = 'woe_ist_lang';
export function Header() {
  const { t, lang, base } = useSite();
  const { openForm } = useUi();
  const [open, setOpen] = useState(false);
  useEffect(() => { try { localStorage.setItem(LS, lang); } catch { /* ignore */ } }, [lang]);
  const items: [string, string][] = [['night', '#night'], ['program', '#program'], ['extras', '#extras'], ['price', '#price'], ['departures', '#departures']];
  const close = () => setOpen(false);
  return (
    <header className="hdr">
      <div className="wrap hdr__in">
        <a className="brand" href="#top" onClick={close}>World of Ethnic<span> · {t.brandSub}</span></a>
        <nav className={`nav${open ? ' is-open' : ''}`} id="nav" aria-label={t.hdr.menu}>
          {items.map(([k, href]) => <a key={k} href={href} onClick={close}>{t.nav[k as keyof typeof t.nav]}</a>)}
          <a href="#contact" className="nav__contact" onClick={close}>{t.hdr.contacts}</a>
        </nav>
        <div className="hdr__right">
          <div className="lang" role="group" aria-label={t.hdr.langLabel}>
            {(['ru', 'bg'] as const).map((l) => l === lang
              ? <span key={l} className="lang__on" aria-current="true" lang={l}>{l.toUpperCase()}</span>
              : <a key={l} href={`${base}${l}/`} hrefLang={l} lang={l} aria-label={l === 'ru' ? t.hdr.ruName : t.hdr.bgName}
                  onClick={(e) => {
                    try { localStorage.setItem(LS, l); } catch { /* ignore */ }
                    // keep UTM / query string across the language switch
                    e.preventDefault(); track.languageSwitch(lang, l);
                    window.setTimeout(() => { location.href = `${base}${l}/${location.search}${location.hash}`; }, 120);
                  }}>{l.toUpperCase()}</a>)}
          </div>
          <a className="btn btn--sm btn--ghost hdr__contacts" href="#contact">{t.hdr.contacts}</a>
          <button className="btn btn--sm hdr__cta" type="button" onClick={() => openForm('header')}>{t.hdr.cta}</button>
          <button className="burger" type="button" aria-label={t.hdr.menu} aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}><span /><span /><span /></button>
        </div>
      </div>
    </header>
  );
}

export function Hero() {
  const { t } = useSite();
  const { openForm } = useUi();
  const h = t.hero;
  return (
    <section className="hero" id="top">
      <div className="hero__art"><Pic id="hero" className="hero__img" eager sizes="(max-width:800px) 100vw, 60vw" /></div>
      <div className="wrap hero__in">
        <div className="hero__text">
          <p className="eyebrow">{h.eyebrow}</p>
          <h1>{h.h1}</h1>
          <p className="hero__dates">{h.dates} <span aria-hidden="true">·</span> {h.length}</p>
          <p className="hero__price"><span>{h.from}</span> <strong>{h.price}</strong> <span>{h.per}</span></p>
          <p className="hero__lead">{h.text}</p>
          <div className="hero__btns">
            <button className="btn btn--lg" type="button" onClick={() => openForm('hero')}>{h.cta}</button>
            <a className="btn btn--lg btn--ghost" href="#program">{h.more}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TourFacts() {
  const { t } = useSite();
  return (
    <section className="facts" aria-label={t.hero.h1}>
      <ul className="wrap facts__list">{t.facts.map((f) => <li key={f.k}><strong>{f.k}</strong><span>{f.v}</span></li>)}</ul>
    </section>
  );
}

