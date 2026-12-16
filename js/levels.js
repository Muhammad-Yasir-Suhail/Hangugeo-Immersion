// TOPIK levels used across the app: 1 (easiest) … 6. Levels 1–2 are TOPIK I, 3–6 TOPIK II.
// Words come from the KRDict learner levels (beginner → 1–2, intermediate → 3–4, advanced → 5–6, split by frequency).
export const LEVELS = [1, 2, 3, 4, 5, 6];
export const lvName = L => !L ? '' : `TOPIK ${L}`;
export const lvShort = L => !L ? '' : String(L);
// rough size of each level in this app: new Hanja / new words
export const LV_INFO = { 1: [0, 883], 2: [0, 887], 3: [300, 1787], 4: [300, 1786], 5: [300, 2177], 6: [300, 2380] };
