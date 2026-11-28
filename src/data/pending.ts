/**
 * DATA AWAITING CONFIRMATION (see /pending-confirmations.md). Every entry stays hidden until confirmed:true AND value set.
 * When the answer arrives: fill `value` (RU/BG text or number), set confirmed:true — the UI picks it up, no redesign needed.
 */
export interface Pending<T> { confirmed: boolean; value: T | null }
const none = { confirmed: false, value: null };
export const PENDING = {
  hotelName: none as Pending<string>,
  hotelArea: none as Pending<{ ru: string; bg: string }>,
  payment: none as Pending<{ ru: string[]; bg: string[] }>,
  cancellation: none as Pending<{ ru: string[]; bg: string[] }>,
  discountStudent: { confirmed: false, value: 4.6 } as Pending<number>,   // period of validity not confirmed
  discountChild12: { confirmed: false, value: 10.2 } as Pending<number>,  // period of validity not confirmed
  surchargeSingleRoom: { confirmed: false, value: 101 } as Pending<number>,
  surchargeDoubleSeat: { confirmed: false, value: 101 } as Pending<number>,
};
export const shown = <T,>(p: Pending<T>): T | null => (p.confirmed && p.value != null ? p.value : null);
