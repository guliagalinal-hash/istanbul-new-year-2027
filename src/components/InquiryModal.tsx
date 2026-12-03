import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSite, useUi } from '../context';
import { config } from '../config';
import { track, getUtm } from '../analytics';
import { TOUR } from '../data/tour';
import { DEPARTURES, type CityId } from '../data/departures';
import { DINNER_IDS, type DinnerId } from '../data/dinners';

const PHONE_RE = /^\+?[\d\s().-]{6,25}$/;
const CITY_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]{1,59}$/u;
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
type Status = 'idle' | 'sending' | 'ok' | 'error' | 'rate';
interface Vals { name: string; phone: string; city: '' | CityId | 'other'; cityOther: string; travelers: string; dinner: DinnerId; comment: string; consent: boolean; website: string }
const empty = (dinner: DinnerId): Vals => ({ name: '', phone: '', city: '', cityOther: '', travelers: '2', dinner, comment: '', consent: false, website: '' });

export function InquiryModal() {
  const { t, lang } = useSite();
  const { modal, closeForm } = useUi();
  const f = t.form;
  const [v, setV] = useState<Vals>(empty('undecided'));
  const [errs, setErrs] = useState<Partial<Record<keyof Vals, string>>>({});
  const [status, setStatus] = useState<Status>('idle');
  const subId = useRef(newId());
  const busy = useRef(false);
  const openId = useRef(0);
  const dlg = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const opener = useRef<Element | null>(null);

  // (re)open: fresh form with the chosen dinner, new idempotency key
  useEffect(() => {
    if (!modal.open) return;
    opener.current = document.activeElement;
    openId.current += 1; started.current = false;
    track.openForm(lang, modal.source);
    if (status === 'ok' || status === 'idle' || status === 'rate') { setV(empty(modal.dinner)); setErrs({}); setStatus('idle'); subId.current = newId(); }
    else setV((x) => ({ ...x, dinner: modal.dinner }));
    document.body.classList.add('modal-open');
    const id = window.setTimeout(() => dlg.current?.querySelector<HTMLElement>('input[name=name]')?.focus(), 30);
    return () => { clearTimeout(id); document.body.classList.remove('modal-open'); (opener.current as HTMLElement | null)?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal.open]);

  // Esc + focus trap
  useEffect(() => {
    if (!modal.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeForm(); return; }
      if (e.key !== 'Tab' || !dlg.current) return;
      const els = [...dlg.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modal.open, closeForm]);

  const start = () => { if (!started.current) { started.current = true; track.formStart(lang, modal.source, openId.current); } };
  const set = <K extends keyof Vals>(k: K, val: Vals[K]) => setV((x) => ({ ...x, [k]: val }));

  function validate(): Partial<Record<keyof Vals, string>> {
    const e: Partial<Record<keyof Vals, string>> = {};
    if (v.name.trim().length < 2) e.name = f.errName;
    const digits = v.phone.replace(/\D/g, '');
    if (!PHONE_RE.test(v.phone.trim()) || digits.length < 6 || digits.length > 15) e.phone = f.errPhone;
    if (!v.city) e.city = f.errCity;
    if (v.city === 'other' && !CITY_RE.test(v.cityOther.trim())) e.cityOther = f.errCityOther;
    const n = Number(v.travelers); if (!Number.isInteger(n) || n < 1 || n > 50) e.travelers = f.errTravelers;
    if (!v.consent) e.consent = f.errConsent;
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (busy.current) return;                       // blocks double submit
    const e = validate(); setErrs(e);
    if (Object.keys(e).length) { dlg.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(); return; }
    busy.current = true; setStatus('sending'); track.formSubmit(lang, modal.source);
    const body = {
      tour_id: TOUR.id, pageLang: lang, name: v.name.trim(), phone: v.phone.trim(), city: v.city, cityOther: v.city === 'other' ? v.cityOther.trim() : '', travelers: Number(v.travelers),
      dinner: v.dinner, comment: v.comment.trim(), consent: true, source: modal.source, utm: getUtm(),
      clientTime: new Date().toISOString(), submissionId: subId.current, website: v.website,
      pageUrl: location.origin + location.pathname,
    };
    try {
      const res = await fetch(config.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null) as { ok?: boolean } | null;
      if (res.ok && data && data.ok === true) {
        setStatus('ok');
        track.lead(lang, { section: modal.source, dinner: v.dinner, city: v.city, travelers: Number(v.travelers), submissionId: subId.current }); // only after server confirmation
      } else { setStatus(res.status === 429 ? 'rate' : 'error'); track.formError(lang, modal.source, res.status === 429 ? 'rate_limited' : `server_${res.status}`); }
    } catch { setStatus('error'); track.formError(lang, modal.source, 'network'); }
    finally { busy.current = false; }
  }

  if (!modal.open) return null;
  const E = (k: keyof Vals) => (errs[k] ? { 'aria-invalid': true as const, 'aria-describedby': `e-${k}` } : {});
  const Err = ({ k }: { k: keyof Vals }) => (errs[k] ? <span className="err" id={`e-${k}`} role="alert">{errs[k]}</span> : null);

  return (
    <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget) closeForm(); }}>
      <div className="modal__box" role="dialog" aria-modal="true" aria-labelledby="m-title" ref={dlg}>
        <button type="button" className="modal__close" onClick={closeForm} aria-label={f.close}><span aria-hidden="true">×</span></button>
        {status === 'ok' ? (
          <div className="modal__ok" role="status">
            <h2 id="m-title">{f.okTitle}</h2>
            <p>{f.okText}</p>
            <button type="button" className="btn" onClick={closeForm}>{f.okClose}</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate onFocus={start}>
            <h2 id="m-title">{f.title}</h2>
            <p className="modal__lead">{f.lead}</p>
            <div className="field">
              <label htmlFor="f-name">{f.name}</label>
              <input id="f-name" name="name" autoComplete="name" value={v.name} onChange={(e) => set('name', e.target.value)} maxLength={100} {...E('name')} />
              <Err k="name" />
            </div>
            <div className="field">
              <label htmlFor="f-phone">{f.phone}</label>
              <input id="f-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={f.phoneHint} value={v.phone} onChange={(e) => set('phone', e.target.value)} maxLength={25} {...E('phone')} />
              <Err k="phone" />
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="f-city">{f.city}</label>
                <select id="f-city" name="city" value={v.city} onChange={(e) => set('city', e.target.value as Vals['city'])} {...E('city')}>
                  <option value="">{f.cityPlaceholder}</option>
                  {DEPARTURES.map((c) => <option key={c.id} value={c.id}>{t.dep.cities[c.id]}</option>)}
                  <option value="other">{f.cityOther}</option>
                </select>
                {v.city === 'other' && (
                  <input name="cityOther" aria-label={f.cityOther} placeholder={f.cityOtherField} autoComplete="address-level2" maxLength={60} value={v.cityOther} onChange={(e) => set('cityOther', e.target.value)} {...E('cityOther')} />
                )}
                <Err k="city" /><Err k="cityOther" />
              </div>
              <div className="field">
                <label htmlFor="f-trav">{f.travelers}</label>
                <input id="f-trav" name="travelers" type="number" inputMode="numeric" min={1} max={50} value={v.travelers} onChange={(e) => set('travelers', e.target.value)} {...E('travelers')} />
                <Err k="travelers" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="f-dinner">{f.dinner} <small>({f.optional})</small></label>
              <select id="f-dinner" name="dinner" value={v.dinner} onChange={(e) => set('dinner', e.target.value as DinnerId)}>
                {DINNER_IDS.map((d) => <option key={d} value={d}>{f.dinnerOpts[d]}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-comment">{f.comment} <small>({f.optional})</small></label>
              <textarea id="f-comment" name="comment" rows={3} maxLength={1000} value={v.comment} onChange={(e) => set('comment', e.target.value)} />
            </div>
            <div className="hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set('website', e.target.value)} /></label></div>
            <div className="check-wrap">
              <label className="check">
                <input type="checkbox" name="consent" checked={v.consent} onChange={(e) => set('consent', e.target.checked)} {...E('consent')} />
                <span>{f.consent}{config.seller.privacyUrl && <> <a href={config.seller.privacyUrl} target="_blank" rel="noopener">{f.privacy}</a></>}</span>
              </label>
              <Err k="consent" />
            </div>
            {Object.keys(errs).length > 0 && <p className="err err--sum" role="alert">{f.errSummary}</p>}
            {(status === 'error' || status === 'rate') && <p className="msg msg--err" role="alert">{status === 'rate' ? f.rate : f.fail}</p>}
            <button className="btn btn--lg btn--block" type="submit" disabled={status === 'sending'}>{status === 'sending' ? f.sending : f.submit}</button>
          </form>
        )}
      </div>
    </div>
  );
}
