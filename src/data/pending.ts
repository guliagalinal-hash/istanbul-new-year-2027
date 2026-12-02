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
  surchargeSingleRoom: { confirmed: false, value: 101 } as Pending<number>,
  surchargeDoubleSeat: { confirmed: false, value: 101 } as Pending<number>,
};
export const shown = <T,>(p: Pending<T>): T | null => (p.confirmed && p.value != null ? p.value : null);
