// פותח לקוד שלנו (sync.js, shared.js) דלתות באתר:
// להחליף את רשימת הפלייליסטים שעל המסך אחרי עדכון, לפתוח פלייליסט, ולדעת איזה פלייליסט מוצג.
const LIST = '[se,D]=(0,v.useState)(fi),';
const DOORS = LIST + '__set=(window.__openPlaylist=e=>{Ie(),ge(e)},window.__setPlaylists=D),';
const VIEW = 'className:`pl-view`,children:[(0,O.jsxs)(`div`,{className:`pl-head`';
const CARD = 'className:`pl-card`,onClick:()=>r(e.id)';

const once = (js, part) => js.split(part).length === 2;
// אם האתר המקורי השתנה וקטע לא נמצא - הקוד נשאר כמו שהוא, והעדכון יופיע בפתיחה הבאה.
export function patchSyncHook(js) {
  if (once(js, LIST)) js = js.replace(LIST, () => DOORS);
  if (once(js, VIEW)) js = js.replace(VIEW, () => VIEW.replace('pl-view`,', 'pl-view`,"data-id":u.id,'));
  if (once(js, CARD)) js = js.replace(CARD, () => '"data-id":e.id,' + CARD);
  return js;
}
