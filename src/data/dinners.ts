export type DinnerId = 'undecided' | 'gar_gazino' | 'bosphorus_cruise' | 'no_dinner';
export const DINNER_IDS: DinnerId[] = ['undecided', 'gar_gazino', 'bosphorus_cruise', 'no_dinner'];
export const DINNERS = {
  gar_gazino: { price: 100, time: '21:00–03:00', image: 'dinnerGarGazino' },
  cruise: { priceFrom7: 155, price2to6: 99, time: '20:00–01:30', image: 'dinnerCruise' },
  none: { image: 'dinnerFree' },
} as const;
