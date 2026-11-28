// Consent-gated analytics: GA4 / GTM (Consent Mode v2) and Meta Pixel. No personal data is ever sent in events.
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
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

function gtag(..._a: unknown[]) { const w = window as W; (w.dataLayer = w.dataLayer || []).push(arguments); }

/** Called once on the client: reads UTM (kept only in sessionStorage) and applies stored consent. */
export function initAnalytics() {
  try {
    const q = new URLSearchParams(location.search); const found: Record<string, string> = {};
    for (const k of UTM_KEYS) { const v = q.get(k); if (v) found[k] = v.slice(0, 120); }
    if (Object.keys(found).length) sessionStorage.setItem('woe_ist_utm', JSON.stringify(found));
    utm = JSON.parse(sessionStorage.getItem('woe_ist_utm') || '{}');
  } catch { utm = {}; }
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
  if ((c.analytics || c.marketing) && !gaLoaded) loadGoogle();
  if (c.marketing && !metaLoaded) loadMeta();
  if (!c.marketing && metaLoaded && w.fbq) w.fbq('consent', 'revoke');
  if (c.marketing && metaLoaded && w.fbq) w.fbq('consent', 'grant');
  flushPending();
}

function loadGoogle() {
  const { gtmId, ga4Id } = config.analytics; if (!gtmId && !ga4Id) return;
  gaLoaded = true; const w = window as W; w.dataLayer = w.dataLayer || [];
  const s = document.createElement('script'); s.async = true;
  if (gtmId) {
    w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  } else {
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
    w.gtag!('js', new Date()); w.gtag!('config', ga4Id, { send_page_view: false });
  }
  document.head.appendChild(s);
}
function loadMeta() {
  const id = config.analytics.metaPixelId; if (!id) return;
  metaLoaded = true; const w = window as W;
  if (!w.fbq) {
    const n = function (...a: unknown[]) { (n as unknown as { queue: unknown[] }).queue.push(a); } as unknown as NonNullable<W['fbq']>;
    n.queue = []; n.loaded = true; w.fbq = n; w._fbq = n;
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
  }
  w.fbq('init', id); w.fbq('consent', 'grant');
}

// Events requested before consent are kept in memory (no storage, no network) and sent only after it is granted.
type Ev = { name: string; params: Record<string, string | number | boolean>; meta?: { event: string; custom?: boolean } | null; once?: string };
const queue: Ev[] = [];
function flushPending() { const q = queue.splice(0); for (const e of q) emit(e); }

function emit(e: Ev) {
  const w = window as W;
  const googleOn = consent.analytics && !!(config.analytics.gtmId || config.analytics.ga4Id);
  const metaOn = consent.marketing && !!e.meta && !!config.analytics.metaPixelId;
  // No decision yet → keep in memory (once per event) until the visitor chooses.
  if (!readConsent()) { if (!queue.some((q) => q.once && q.once === e.once)) queue.push(e); return; }
  if (googleOn && !(e.once && sent.has(`${e.once}:g`))) {
    if (e.once) sent.add(`${e.once}:g`);
    w.dataLayer = w.dataLayer || []; w.gtag = w.gtag || gtag;
    w.gtag('event', e.name, e.params);
  }
  if (metaOn && w.fbq && !(e.once && sent.has(`${e.once}:m`))) {
    if (e.once) sent.add(`${e.once}:m`);
    const body = e.meta!.event === 'Lead' ? { content_name: TOUR.id } : { content_name: TOUR.id, content_category: 'tour' };
    w.fbq(e.meta!.custom ? 'trackCustom' : 'track', e.meta!.event, body);
  }
}

const base = (lang: string) => ({ tour_id: TOUR.id, language: lang });
export type Source = 'header' | 'hero' | 'night_gar_gazino' | 'night_cruise' | 'night_none' | 'price' | 'extras' | 'contact' | 'sticky' | 'form_success';

export const track = {
  pageView: (lang: string) => emit({ name: 'page_view', params: { ...base(lang), page_location: location.origin + location.pathname, page_title: document.title }, meta: { event: 'PageView' }, once: 'page_view' }),
  viewTour: (lang: string) => emit({ name: 'view_tour', params: { ...base(lang), value: TOUR.basePrice, currency: TOUR.currency }, meta: { event: 'ViewContent' }, once: 'view_tour' }),
  selectDinner: (lang: string, dinner: string) => emit({ name: 'select_new_year_dinner', params: { ...base(lang), dinner_option: dinner }, once: `dinner_${dinner}` }),
  formStart: (lang: string, source: string) => emit({ name: 'form_start', params: { ...base(lang), form_source: source }, once: 'form_start' }),
  lead: (lang: string, p: { source: string; dinner: string; city: string; travelers: number }) =>
    emit({ name: 'generate_lead', params: { ...base(lang), form_source: p.source, dinner_option: p.dinner, departure_city: p.city, travelers: p.travelers, ...utm }, meta: { event: 'Lead' }, once: 'lead' }),
  clickPhone: (lang: string, where: string) => emit({ name: 'click_phone', params: { ...base(lang), link_location: where } }),
  clickViber: (lang: string, where: string) => emit({ name: 'click_viber', params: { ...base(lang), link_location: where } }),
  clickEmail: (lang: string, where: string) => emit({ name: 'click_email', params: { ...base(lang), link_location: where } }),
};
