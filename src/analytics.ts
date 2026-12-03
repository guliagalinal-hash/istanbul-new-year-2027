// Consent-gated analytics: GA4 (direct gtag, or GTM if GTM_ID is set — never both) with Consent Mode v2, and Meta Pixel.
// No personal data (name, phone, e-mail, comment) is ever sent. All events carry tour_id, language, page_location.
import { config } from './config';
import { TOUR } from './data/tour';

export interface Consent { analytics: boolean; marketing: boolean }
const KEY = 'woe_ist_consent_v1';
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean }; _fbq?: unknown };

export function readConsent(): Consent | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v.analytics === 'boolean' && typeof v.marketing === 'boolean') return v; } catch { /* storage blocked */ }
  return null;
}
export function saveConsent(c: Consent) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* ignore */ }
  applyConsent(c);
}

const sent = new Set<string>();
let gaLoaded = false, metaLoaded = false, consent: Consent = { analytics: false, marketing: false };
let utm: Record<string, string> = {};
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const UTM_STORE = 'woe_ist_utm';

function gtag(..._a: unknown[]) { const w = window as W; (w.dataLayer = w.dataLayer || []).push(arguments); }

/** UTM are read into memory (needed for the lead record). They are written to sessionStorage — and read back from it — only after cookie consent. */
function persistUtm() {
  if (!(consent.analytics || consent.marketing)) return;
  try {
    if (!Object.keys(utm).length) utm = JSON.parse(sessionStorage.getItem(UTM_STORE) || '{}');
    else sessionStorage.setItem(UTM_STORE, JSON.stringify(utm));
  } catch { /* ignore */ }
}
export function initAnalytics() {
  try {
    const q = new URLSearchParams(location.search);
    for (const k of UTM_KEYS) { const v = q.get(k); if (v) utm[k] = v.slice(0, 120); }
  } catch { /* ignore */ }
  const c = readConsent(); if (c) applyConsent(c);
}
export const getUtm = () => utm;

export function applyConsent(c: Consent) {
  consent = c;
  const w = window as W; w.dataLayer = w.dataLayer || []; w.gtag = w.gtag || gtag;
  w.gtag('consent', 'update', {
    analytics_storage: c.analytics ? 'granted' : 'denied',
    ad_storage: c.marketing ? 'granted' : 'denied',
    ad_user_data: c.marketing ? 'granted' : 'denied',
    ad_personalization: c.marketing ? 'granted' : 'denied',
  });
  persistUtm();
  if ((c.analytics || c.marketing) && !gaLoaded) loadGoogle();
  if (c.marketing && !metaLoaded) loadMeta();
  if (metaLoaded && w.fbq) w.fbq('consent', c.marketing ? 'grant' : 'revoke');
  flushPending();
}

function loadGoogle() {
  const { gtmId, ga4Id } = config.analytics; if (!gtmId && !ga4Id) return;
  gaLoaded = true; const w = window as W; w.dataLayer = w.dataLayer || [];
  const s = document.createElement('script'); s.async = true;
  if (gtmId) {                                   // GTM replaces direct gtag (no duplicate hits)
    w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  } else {
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
    const debug = /[?&]ga_debug=1(&|$)/.test(location.search);   // optional: ?ga_debug=1 → GA4 DebugView
    w.gtag!('js', new Date()); w.gtag!('config', ga4Id, debug ? { send_page_view: false, debug_mode: true } : { send_page_view: false });
  }
  document.head.appendChild(s);
}
function loadMeta() {
  const id = config.analytics.metaPixelId; if (!id) return;
  metaLoaded = true; const w = window as W;
  if (!w.fbq) {
    // Standard Meta stub: once fbevents.js has loaded it sets callMethod, so every later call (Lead, Contact…) is processed, not queued forever.
    type Stub = NonNullable<W['fbq']> & { callMethod?: (...a: unknown[]) => void; push?: unknown; version?: string };
    const n: Stub = function (this: unknown, ..._a: unknown[]) { const s = n as Stub; if (s.callMethod) s.callMethod.apply(s, arguments as unknown as unknown[]); else s.queue!.push(arguments); } as Stub;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []; w.fbq = n; w._fbq = n;
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
  }
  w.fbq('consent', 'grant'); w.fbq('init', id);
}

// Events requested before a consent decision are kept in memory (no storage, no network) and sent only after consent is granted.
type Params = Record<string, string | number | boolean>;
type Ev = { name: string; params: Params; meta?: { event: string; custom?: boolean; params?: Params } | null; once?: string };
const queue: Ev[] = [];
function flushPending() { const q = queue.splice(0); for (const e of q) emit(e); }

function emit(e: Ev) {
  const w = window as W;
  const googleOn = consent.analytics && !!(config.analytics.gtmId || config.analytics.ga4Id);
  const metaOn = consent.marketing && !!e.meta && !!config.analytics.metaPixelId;
  if (!readConsent()) { if (!e.once || !queue.some((q) => q.once === e.once)) queue.push(e); return; }
  if (googleOn && !(e.once && sent.has(`${e.once}:g`))) {
    if (e.once) sent.add(`${e.once}:g`);
    w.dataLayer = w.dataLayer || []; w.gtag = w.gtag || gtag;
    w.gtag('event', e.name, e.params);
  }
  if (metaOn && w.fbq && !(e.once && sent.has(`${e.once}:m`))) {
    if (e.once) sent.add(`${e.once}:m`);
    w.fbq(e.meta!.custom ? 'trackCustom' : 'track', e.meta!.event, { content_name: TOUR.id, tour_id: TOUR.id, content_category: 'tour', ...(e.meta!.params ?? {}) }, e.once ? { eventID: e.once } : undefined);
  }
}

const loc = () => location.origin + location.pathname;      // no query string / fragment in analytics
const base = (lang: string, section?: string): Params => ({ tour_id: TOUR.id, language: lang, page_location: loc(), ...(section ? { source_section: section } : {}) });
export type Source = 'header' | 'hero' | 'dinner_restaurant' | 'dinner_cruise' | 'no_dinner' | 'price' | 'extras' | 'contacts' | 'mobile_sticky';
export type ClickKind = 'phone' | 'viber' | 'email' | 'telegram';

export const track = {
  pageView: (lang: string) => emit({ name: 'page_view', params: { ...base(lang), page_title: document.title }, meta: { event: 'PageView' }, once: 'page_view' }),
  viewTour: (lang: string) => emit({ name: 'view_tour', params: { ...base(lang, 'price'), value: TOUR.basePrice, currency: TOUR.currency }, meta: { event: 'ViewContent', params: { content_ids: [TOUR.id], content_type: 'product', value: TOUR.basePrice, currency: TOUR.currency } }, once: 'view_tour' }),
  openForm: (lang: string, section: string) => emit({ name: 'open_form', params: base(lang, section) }),
  formStart: (lang: string, section: string, openId: number) => emit({ name: 'form_start', params: base(lang, section), once: `form_start:${openId}` }),
  formSubmit: (lang: string, section: string) => emit({ name: 'form_submit', params: base(lang, section) }),
  formError: (lang: string, section: string, errorType: string) => emit({ name: 'form_error', params: { ...base(lang, section), error_type: errorType } }),
  lead: (lang: string, p: { section: string; dinner: string; city: string; travelers: number; submissionId: string }) =>
    emit({ name: 'generate_lead', params: { ...base(lang, p.section), dinner_option: p.dinner, departure_city: p.city, travelers: p.travelers, ...utm }, meta: { event: 'Lead', params: { content_ids: [TOUR.id], content_type: 'product' } }, once: `lead:${p.submissionId}` }),
  selectDinner: (lang: string, dinner: string, section: string) => emit({ name: 'select_new_year_dinner', params: { ...base(lang, section), dinner_option: dinner } }),
  expandItinerary: (lang: string, day: number) => emit({ name: 'expand_itinerary', params: { ...base(lang, 'itinerary'), day_number: day } }),
  languageSwitch: (lang: string, to: string) => emit({ name: 'language_switch', params: { ...base(lang, 'header'), language_from: lang, language_to: to, transport_type: 'beacon' } }),
  click: (lang: string, kind: ClickKind, section: string) => emit({
    name: `click_${kind}`, params: base(lang, section),
    meta: kind === 'telegram' ? null : { event: 'Contact', params: { contact_method: kind, source_section: section } },
  }),
};
