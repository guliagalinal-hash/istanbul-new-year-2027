import type { ImgId } from './images';
/** Paid extras — names/prices from source-tour-program.pdf. Minimum group sizes are intentionally not published. */
export interface Extra { id: 'bosphorus' | 'asia' | 'dolmabahce'; price: number; duration: string | null; image: ImgId; ticketTL: number | null }
export const EXTRAS: Extra[] = [
  { id: 'bosphorus', price: 30, duration: '1:15', image: 'bosphorusCruise', ticketTL: null },
  { id: 'asia', price: 25, duration: null, image: 'kadikoy', ticketTL: null },
  { id: 'dolmabahce', price: 13, duration: null, image: 'dolmabahcePalace', ticketTL: 2000 },
];
