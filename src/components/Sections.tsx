import { useEffect, useRef, useState } from 'react';
import { useSite, useUi } from '../context';
import { Pic } from './Pic';
import { Lightbox } from './Lightbox';
import { config } from '../config';
import { track } from '../analytics';
import { TOUR, eur } from '../data/tour';
import { DINNERS } from '../data/dinners';
import { DAYS } from '../data/itinerary';
import { EXTRAS } from '../data/extras';
import { DEPARTURES } from '../data/departures';
import { CONDITION_IDS } from '../data/conditions';
import { PENDING, shown } from '../data/pending';
import type { ImgId } from '../data/images';

const Head = ({ eyebrow, title, lead, light }: { eyebrow?: string; title: string; lead?: string; light?: boolean }) => (
  <div className={`sec__head${light ? ' sec__head--light' : ''}`}>
    {eyebrow && <p className="eyebrow">{eyebrow}</p>}
    <h2>{title}</h2>
    {lead && <p className="lead">{lead}</p>}
  </div>
);
const Tick = ({ children }: { children: string }) => <li>{children}</li>;

export function Included() {
  const { t } = useSite();
  const c = t.inc;
  return (
    <section className="sec sec--light" id="tour">
      <div className="wrap">
        <Head title={c.title} lead={c.lead} />
        <div className="inc">
          <div className="inc__box inc__box--yes">
            <h3><span className="tag tag--in">{c.inTitle}</span></h3>
            <ul className="ticks ticks--light">{c.included.map((x) => <Tick key={x}>{x}</Tick>)}</ul>
          </div>
          <div className="inc__box inc__box--no">
            <h3><span className="tag tag--opt">{c.outTitle}</span></h3>
            <ul className="ticks">{c.extra.map((x) => <Tick key={x}>{x}</Tick>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function NewYearNight() {
  const { t, lang } = useSite();
  const { openForm } = useUi();
  const n = t.night;
  const pick = (src: 'dinner_restaurant' | 'dinner_cruise' | 'no_dinner', d: 'gar_gazino' | 'bosphorus_cruise' | 'no_dinner') => { track.selectDinner(lang, d, src); openForm(src, d); };
  return (
    <section className="sec sec--dark" id="night">
      <div className="wrap">
        <Head eyebrow={n.eyebrow} title={n.title} lead={n.lead} />
        <div className="dinners">
          <article className="dinner">
            <Pic id="dinnerGarGazino" className="dinner__img" sizes="(max-width:900px) 100vw, 560px" />
            <div className="dinner__body">
              <h3>{n.gar.name}</h3>
              <p className="dinner__text">{n.gar.text}</p>
              <p className="dinner__price"><strong>{eur(DINNERS.gar_gazino.price)}</strong> <span>{n.perPerson}</span></p>
              <button className="btn" type="button" onClick={() => pick('dinner_restaurant', 'gar_gazino')}>{n.gar.cta}</button>
            </div>
          </article>
          <article className="dinner">
            <Pic id="dinnerCruise" className="dinner__img" sizes="(max-width:900px) 100vw, 560px" />
            <div className="dinner__body">
              <h3>{n.cruise.name}</h3>
              <p className="dinner__text">{n.cruise.text}</p>
              <p className="dinner__price"><span>{n.from}</span> <strong>{eur(DINNERS.cruise.priceFrom)}</strong> <span>{n.perPerson}</span></p>
              <button className="btn" type="button" onClick={() => pick('dinner_cruise', 'bosphorus_cruise')}>{n.cruise.cta}</button>
            </div>
          </article>
        </div>
        <article className="dinner-none">
          <div>
            <h3>{n.none.name}</h3>
            <p>{n.none.text}</p>
          </div>
          <button className="btn btn--outline-light" type="button" onClick={() => pick('no_dinner', 'no_dinner')}>{n.none.cta}</button>
        </article>
      </div>
    </section>
  );
}

function DayCard({ idx }: { idx: number }) {
  const { t, lang } = useSite();
  const [open, setOpen] = useState(false);
  const [lb, setLb] = useState<number | null>(null);
  const day = DAYS[idx]; const txt = t.itin.days[idx];
  const all: ImgId[] = [...day.media, ...day.thumbs];
  const dt = new Date(day.date + 'T12:00:00Z');
  const date = new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'bg-BG', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dt);
  const panel = `day-${day.id}`;
  return (
    <article className="day">
      <div className="day__media">
        <button type="button" className="day__main" onClick={() => setLb(0)} aria-label={t.itin.dayWord + ' ' + day.id}>
          <Pic id={day.media[0]} sizes="(max-width:900px) 100vw, 480px" />
        </button>
        {all.length > 1 && (
          <div className="day__thumbs">
            {all.slice(1, 4).map((id, k) => (
              <button type="button" key={id} onClick={() => setLb(k + 1)} aria-label={String(k + 2)}><Pic id={id} sizes="160px" /></button>
            ))}
          </div>
        )}
      </div>
      <div className="day__body">
        <p className="day__date"><span>{t.itin.dayWord} {day.id}</span> · {date}</p>
        <h3>{txt.title}</h3>
        <p>{txt.text}</p>
        <button className="more" type="button" aria-expanded={open} aria-controls={panel} onClick={() => { if (!open) track.expandItinerary(lang, day.id); setOpen(!open); }}>
          {open ? t.itin.less : t.itin.more}<i className="chev" aria-hidden="true" />
        </button>
        <div className={`collapse${open ? ' is-open' : ''}`} id={panel} {...(open ? {} : { inert: true })}>
          <div className="collapse__in">
            <h4><span className="tag tag--in">{t.itin.included}</span></h4>
            <ul className="ticks">{txt.included.map((x) => <Tick key={x}>{x}</Tick>)}</ul>
            {txt.optional.length > 0 && (<>
              <h4><span className="tag tag--opt">{t.itin.optional}</span></h4>
              <ul className="ticks">{txt.optional.map((x) => <Tick key={x}>{x}</Tick>)}</ul>
            </>)}
          </div>
        </div>
      </div>
      {lb !== null && <Lightbox items={all} start={lb} onClose={() => setLb(null)} />}
    </article>
  );
}

export function Itinerary() {
  const { t } = useSite();
  return (
    <section className="sec sec--light" id="program">
      <div className="wrap">
        <Head eyebrow={t.itin.eyebrow} title={t.itin.title} lead={t.itin.lead} />
        <div className="days">{DAYS.map((_, i) => <DayCard key={i} idx={i} />)}</div>
      </div>
    </section>
  );
}

export function Extras() {
  const { t } = useSite();
  const { openForm } = useUi();
  const e = t.extras;
  return (
    <section className="sec sec--tint" id="extras">
      <div className="wrap">
        <Head eyebrow={e.eyebrow} title={e.title} lead={e.lead} />
        <div className="extras">
          {EXTRAS.map((x) => {
            const tx = e[x.id];
            return (
              <article className="extra" key={x.id}>
                <Pic id={x.image} className="extra__img" sizes="(max-width:900px) 100vw, 360px" />
                <div className="extra__body">
                  <h3>{tx.name}</h3>
                  <p>{tx.text}</p>
                  <p className="extra__meta">
                    {tx.duration && <span>{e.duration}: {tx.duration}</span>}
                    {x.ticketTL !== null && <span>{e.ticket} ({e.ticketTl.replace('{n}', String(x.ticketTL))})</span>}
                  </p>
                  <p className="extra__price"><strong>{eur(x.price)}</strong> <span>{e.perPerson}</span></p>
                </div>
              </article>
            );
          })}
        </div>
        <p className="center"><button className="btn" type="button" onClick={() => openForm('extras')}>{e.cta}</button></p>
      </div>
    </section>
  );
}

export function PriceBlock() {
  const { t, lang } = useSite();
  const { openForm } = useUi();
  const ref = useRef<HTMLElement>(null);
  const p = t.price;
  useEffect(() => {
    const el = ref.current; if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { track.viewTour(lang); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, [lang]);
  return (
    <section className="sec sec--dark" id="price" ref={ref}>
      <div className="wrap price">
        <div>
          <Head eyebrow={p.eyebrow} title={p.title} light />
          <p className="price__big"><span>{p.from}</span> <strong>{eur(TOUR.basePrice)}</strong> <span>{p.per}</span></p>
          <p className="price__note">{p.note}</p>
          <button className="btn btn--lg" type="button" onClick={() => openForm('price')}>{p.cta}</button>
        </div>
        <div className="price__in">
          <h3>{p.inTitle}</h3>
          <ul className="ticks">{p.included.map((x) => <Tick key={x}>{x}</Tick>)}</ul>
        </div>
      </div>
    </section>
  );
}

export function Departures() {
  const { t } = useSite();
  const d = t.dep;
  return (
    <section className="sec sec--light" id="departures">
      <div className="wrap">
        <Head eyebrow={d.eyebrow} title={d.title} lead={d.lead} />
        <ul className="cities">
          {DEPARTURES.map((c) => (
            <li key={c.id}>
              <strong>{d.cities[c.id]}</strong>
              {c.time ? <span className="cities__time">{c.time}</span> : <span className="cities__arr">({d.byArrangement})</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Conditions() {
  const { t, lang } = useSite();
  const c = t.cond;
  const hotel = shown(PENDING.hotelName); const area = shown(PENDING.hotelArea);
  const pay = shown(PENDING.payment); const cancel = shown(PENDING.cancellation);
  return (
    <section className="sec sec--tint" id="conditions">
      <div className="wrap conds">
        <Head eyebrow={c.eyebrow} title={c.title} />
        <ul className="ticks ticks--wide">{CONDITION_IDS.map((id) => <Tick key={id}>{c.items[id]}</Tick>)}</ul>
        {hotel && <p><strong>{c.hotelTitle}:</strong> {hotel}{area ? `, ${area[lang]}` : ''}</p>}
        {pay && <><h3>{c.payTitle}</h3><ul className="ticks">{pay[lang].map((x) => <Tick key={x}>{x}</Tick>)}</ul></>}
        {cancel && <><h3>{c.cancelTitle}</h3><ul className="ticks">{cancel[lang].map((x) => <Tick key={x}>{x}</Tick>)}</ul></>}
      </div>
    </section>
  );
}

export function ContactCard() {
  const { t, lang } = useSite();
  const { openForm } = useUi();
  const c = t.contact; const ct = config.contact;
  return (
    <section className="sec sec--dark" id="contact">
      <div className="wrap contact">
        <div className="contact__text">
          <h2>{c.title}</h2>
          <p className="lead">{c.text}</p>
          <p className="contact__org">{c.org}</p>
          <p className="contact__phone">{c.phone}: <a href={`tel:${ct.phoneRaw}`} onClick={() => track.click(lang, 'phone', 'contacts')}>{ct.phoneDisplay}</a> · <a href={`mailto:${ct.email}`} onClick={() => track.click(lang, 'email', 'contacts')}>{ct.email}</a></p>
          <div className="contact__btns">
            <a className="btn" href={`tel:${ct.phoneRaw}`} onClick={() => track.click(lang, 'phone', 'contacts')}>{c.call}</a>
            <a className="btn btn--outline-light" href={ct.viberLink} onClick={() => track.click(lang, 'viber', 'contacts')}>{c.viber}</a>
            <a className="btn btn--outline-light" href={`mailto:${ct.email}`} onClick={() => track.click(lang, 'email', 'contacts')}>{c.email}</a>
            {ct.telegramLink && <a className="btn btn--outline-light" href={ct.telegramLink} target="_blank" rel="noopener noreferrer" onClick={() => track.click(lang, 'telegram', 'contacts')}>{c.telegram}</a>}
            <button className="btn btn--ghost" type="button" onClick={() => openForm('contacts')}>{c.cta}</button>
          </div>
        </div>
        <figure className="contact__fig">
          <Pic id="galata" className="arch" sizes="(max-width:900px) 90vw, 440px" />
          <figcaption>{c.tagline}</figcaption>
        </figure>
      </div>
    </section>
  );
}

export function Footer() {
  const { t } = useSite();
  const { openCookieSettings } = useUi();
  const [legal, setLegal] = useState(false);
  const f = t.footer; const s = config.seller;
  const sellerLines = [s.name, s.address, s.registrationNo, s.licenseInfo].filter(Boolean) as string[];
  return (
    <footer className="foot">
      <div className="wrap foot__in">
        <div className="foot__row">
          <span className="foot__h">{f.org}</span>
          <span className="foot__links">
            <button type="button" className="linkbtn" aria-expanded={legal} aria-controls="legal" onClick={() => setLegal(!legal)}>{f.legal}</button>
            {s.privacyUrl && <a href={s.privacyUrl}>{f.privacy}</a>}
            <button type="button" className="linkbtn" onClick={openCookieSettings}>{f.cookies}</button>
          </span>
        </div>
        <div className={`collapse${legal ? ' is-open' : ''}`} id="legal" {...(legal ? {} : { inert: true })}>
          <div className="collapse__in foot__legal">
            {sellerLines.map((l) => <p key={l}>{l}</p>)}
            <p>{f.legalIns}</p>
            <p><a href="#conditions" onClick={() => setLegal(false)}>{f.legalCond}</a></p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function StickyCta() {
  const { t } = useSite();
  const { openForm, modal } = useUi();
  return (
    <div className="sticky" hidden={modal.open}>
      <button className="btn btn--lg" type="button" onClick={() => openForm('mobile_sticky')}>{t.sticky}</button>
    </div>
  );
}
