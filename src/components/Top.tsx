import { useEffect, useState } from 'react';
import { useSite, useUi } from '../context';
import { Pic } from './Pic';
import { track } from '../analytics';
import { config } from '../config';

const LS = 'woe_ist_lang';
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const PATH = {
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  viber: 'M12 3c-4.6 0-8 2.6-8 7 0 2.4 1 4.2 2.7 5.4V20l3.1-2.3c.7.1 1.4.2 2.2.2 4.6 0 8-2.6 8-7S16.600 3 12 3zM9 8.500c.5 2 2.500 4.500 5.500 5.500M13 7.500c1.400.2 2.300 1.100 2.500 2.500M13 5.500c2.500.3 4.200 2 4.500 4.500',
  tg: 'M21 4 3 11l5.500 2L10 19l3-3.500 4.500 3.300zM8.500 13 17 7.500',
};
export function Header() {
  const { t, lang } = useSite();
  const { openForm } = useUi();
  const [open, setOpen] = useState(false);
  useEffect(() => { try { localStorage.setItem(LS, lang); } catch { /* ignore */ } }, [lang]);
  const items: [string, string][] = [['night', '#night'], ['program', '#program'], ['extras', '#extras'], ['price', '#price']];
  const close = () => setOpen(false);
  const ct = config.contact;
  return (
    <header className="hdr">
      <div className="wrap hdr__in">
        <a className="brand" href="#top" onClick={close}>World of Ethnic<span> · {t.brandSub}</span></a>
        <nav className={`nav${open ? ' is-open' : ''}`} id="nav" aria-label={t.hdr.menu}>
          {items.map(([k, href]) => <a key={k} href={href} onClick={close}>{t.nav[k as keyof typeof t.nav]}</a>)}
          <a href="#contact" className="nav__contact" onClick={close}>{t.hdr.contacts}</a>
          <button type="button" className="nav__cta btn" onClick={() => { close(); openForm('header'); }}>{t.hdr.cta}</button>
        </nav>
        <div className="hdr__right">
          <div className="qc" role="group" aria-label={t.hdr.quick}>
            <a className="qc__a" href={`tel:${ct.phoneRaw}`} aria-label={t.hdr.call} title={t.hdr.call} onClick={() => track.click(lang, 'phone', 'header')}><Ico d={PATH.phone} /></a>
            <a className="qc__a" href={`mailto:${ct.email}`} aria-label={t.hdr.email} title={t.hdr.email} onClick={() => track.click(lang, 'email', 'header')}><Ico d={PATH.mail} /></a>
            <a className="qc__a" href={ct.viberLink} aria-label={t.hdr.viber} title={t.hdr.viber} onClick={() => track.click(lang, 'viber', 'header')}><Ico d={PATH.viber} /></a>
            {ct.telegramLink && <a className="qc__a" href={ct.telegramLink} target="_blank" rel="noopener noreferrer" aria-label={t.hdr.telegram} title={t.hdr.telegram} onClick={() => track.click(lang, 'telegram', 'header')}><Ico d={PATH.tg} /></a>}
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

