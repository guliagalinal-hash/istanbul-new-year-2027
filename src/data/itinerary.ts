import type { ImgId } from './images';
/** Order of sights follows the operator's programme (PERUN-HOLIDAYS). Sights are NOT redistributed between days. */
export interface Day { id: 1 | 2 | 3 | 4; date: string; media: ImgId[]; thumbs: ImgId[] }
export const DAYS: Day[] = [
  { id: 1, date: '2026-12-30', media: ['hero'], thumbs: [] },
  { id: 2, date: '2026-12-31', media: ['hippodrome', 'blueMosque', 'grandBazaar'], thumbs: ['hagiaSophia', 'topkapiPalace'] },
  { id: 3, date: '2027-01-01', media: ['bosphorusCruise', 'stStephenChurch', 'balat'], thumbs: ['beylerbeyiPalace', 'maidensTower', 'kadikoy'] },
  { id: 4, date: '2027-01-02', media: ['dolmabahcePalace'], thumbs: [] },
];
