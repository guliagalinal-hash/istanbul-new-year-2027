// SITE CONFIGURATION. No secrets here (this file is public): API keys / script URLs live only in Cloudflare env variables.
declare const __SITE_URL__: string;
declare const __ALLOW_INDEX__: string;
declare const __GTM_ID__: string;
declare const __GA4_ID__: string;
declare const __META_PIXEL_ID__: string;
const d = <T,>(v: () => T, fallback: T): T => { try { return v(); } catch { return fallback; } };

export interface SellerInfo { name: string | null; address: string | null; registrationNo: string | null; licenseInfo: string | null; privacyUrl: string | null }

export const config = {
  /** Public address used for canonical/hreflang/OG. Set SITE_URL at build time (Cloudflare Pages → Variables). */
  siteUrl: d(() => __SITE_URL__, 'https://istanbul-new-year-2027.pages.dev'),
  /** Only the production build with ALLOW_INDEX=1 is open for indexing; previews stay noindex. */
  allowIndex: d(() => __ALLOW_INDEX__, '') === '1',
  formEndpoint: '/api/inquiry',
  analytics: {
    // Public identifiers (not secrets). Build variables GTM_ID / GA4_ID / META_PIXEL_ID override the defaults.
    // GTM is intentionally empty: GA4 is connected directly (gtag.js). If GTM_ID is set, GTM is used INSTEAD of direct gtag (never both).
    gtmId: d(() => __GTM_ID__, '') || '',
    ga4Id: d(() => __GA4_ID__, '') || 'G-SW76R8YGJQ',                // GA4 stream "NY Istanbul 2027"
    metaPixelId: d(() => __META_PIXEL_ID__, '') || '2341022143400167', // existing travel-destination pixel
  },
  contact: {
    phoneDisplay: '+359 89 539 6896',
    phoneRaw: '+359895396896',
    /** Personal Viber chat with the same number. Verify on a real phone before launch (see README). */
    viberLink: 'viber://chat?number=%2B359895396896',
    email: 'info@worldofethnic.com',
    /** Telegram is shown only when a verified link is set (not found in the Plovdiv sources — must be confirmed by the owner). */
    telegramLink: null as string | null,
  },
  /** Legal data of the seller/organiser. null values are not shown. Must be completed before production. */
  seller: { name: null, address: null, registrationNo: null, licenseInfo: null, privacyUrl: null } as SellerInfo,
};
