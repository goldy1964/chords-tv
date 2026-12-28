// פותח לקוד שלנו (sync.js, shared.js) דלתות באתר:
// להחליף את רשימת הפלייליסטים שעל המסך אחרי עדכון, לפתוח פלייליסט, ולדעת איזה פלייליסט מוצג.
const LIST = '[se,D]=(0,v.useState)(fi),';
const DOORS = LIST + '__set=(window.__openPlaylist=e=>{Ie(),ge(e)},window.__setPlaylists=D),';
const VIEW = 'className:`pl-view`,children:[(0,O.jsxs)(`div`,{className:`pl-head`';
const CARD = 'className:`pl-card`,onClick:()=>r(e.id)';
// "חזור" בשלט (tv.js) לוחץ על הכפתור הגלוי הראשון שכתוב בו ✕, כי כך נראה כפתור סגירה. בתוך פלייליסט זה היה
// הכפתור שמסיר שיר, ולכן כל "חזור" מחק שיר. כאן הסימן הופך לציור, ו"חזור" לא מזהה אותו.
const REMOVE = '"aria-label":`הסר מהפלייליסט`,children:`✕`';
const CROSS = '(0,O.jsx)(`svg`,{viewBox:`0 0 24 24`,width:`12`,height:`12`,"aria-hidden":!0,children:' +
  '(0,O.jsx)(`path`,{d:`M5 5l14 14M19 5L5 19`,stroke:`currentColor`,strokeWidth:`3`,strokeLinecap:`round`})})';

const once = (js, part) => js.split(part).length === 2;
// אם האתר המקורי השתנה וקטע לא נמצא - הקוד נשאר כמו שהוא, והעדכון יופיע בפתיחה הבאה.
export function patchSyncHook(js) {
  if (once(js, LIST)) js = js.replace(LIST, () => DOORS);
  if (once(js, VIEW)) js = js.replace(VIEW, () => VIEW.replace('pl-view`,', 'pl-view`,"data-id":u.id,'));
  if (once(js, CARD)) js = js.replace(CARD, () => '"data-id":e.id,' + CARD);
  if (once(js, REMOVE)) js = js.replace(REMOVE, () => REMOVE.replace('`✕`', CROSS));
  return js;
}
