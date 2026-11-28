/** Confirmed conditions only; wording lives in content. Unconfirmed items: pending.ts (hidden). */
export const CONDITION_IDS = ['minGroup', 'extrasAtBooking', 'mobility'] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];
