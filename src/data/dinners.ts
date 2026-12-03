export type DinnerId = 'undecided' | 'gar_gazino' | 'bosphorus_cruise' | 'no_dinner';
export const DINNER_IDS: DinnerId[] = ['undecided', 'gar_gazino', 'bosphorus_cruise', 'no_dinner'];
export const DINNERS = {
  gar_gazino: { price: 100, image: 'dinnerGarGazino' },
  cruise: { priceFrom: 155, image: 'dinnerCruise' },
  none: { image: 'dinnerFree' },
} as const;
