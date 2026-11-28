/** Single source of numbers/dates for both language versions. Texts live in src/content/*. */
export const TOUR = {
  id: 'istanbul_ny2027',
  start: '2026-12-30',
  end: '2027-01-02',
  days: 4,
  nights: 3,
  basePrice: 220, // EUR per person, source-tour-program.pdf
  currency: 'EUR',
} as const;
export const eur = (n: number) => `${String(n).replace('.', ',')} €`;
