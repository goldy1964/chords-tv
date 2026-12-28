// השדות שאנחנו מוסיפים לשיר בפלייליסט: note (הערה) ו-set (ההגדרות שנבחרו בו, פירוט ב-song-settings.js).
// פלייליסט משותף נפתח אצל אנשים אחרים, לכן נשמר רק מה שמוכר ותקין.
const line = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const within = (n, min, max) => (typeof n === 'number' && n >= min && n <= max ? Math.round(n * 2) / 2 : undefined);
const drop = (o) => {
  const kept = Object.entries(o).filter(([, x]) => x !== undefined);
  return kept.length ? Object.fromEntries(kept) : undefined;
};
const bool = (x) => (typeof x === 'boolean' ? x : undefined);

export const cleanNote = (s) => line(s, 200) || undefined;
export function cleanSet(set) {
  if (!set || typeof set !== 'object') return undefined;
  const screen = (d) => (d && typeof d === 'object' ? drop({ font: within(d.font, 12, 40), cols: within(d.cols, 1, 4), adj: within(d.adj, -30, 30) }) : undefined);
  const key = within(set.key, -12, 12);
  return drop({
    key: key === undefined ? undefined : Math.trunc(key),
    v: typeof set.v === 'string' && set.v.length <= 1000 && /^https?:\/\//i.test(set.v) ? set.v : undefined,
    repeats: bool(set.repeats), inferred: bool(set.inferred), tv: screen(set.tv), phone: screen(set.phone), pc: screen(set.pc),
  });
}
// שדות ריקים לא נשמרים: JSON.stringify מדלג על undefined
export const extras = (s) => ({ note: cleanNote(s.note), set: cleanSet(s.set) });
