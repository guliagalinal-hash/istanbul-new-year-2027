export type CityId = 'varna' | 'burgas' | 'yambol' | 'ruse' | 'razgrad' | 'shumen';
/** time = null → departure by arrangement (not confirmed, never shown as a time). */
export const DEPARTURES: { id: CityId; time: string | null }[] = [
  { id: 'varna', time: '08:00' },
  { id: 'burgas', time: '10:00' },
  { id: 'yambol', time: '11:00' },
  { id: 'ruse', time: null },
  { id: 'razgrad', time: null },
  { id: 'shumen', time: null },
];
