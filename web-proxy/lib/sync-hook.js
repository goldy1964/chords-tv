// פותח לקוד הסנכרון (sync.js) דלת אחת באתר: להחליף את רשימת הפלייליסטים שעל המסך אחרי עדכון ממכשיר אחר.
const LIST = '[se,D]=(0,v.useState)(fi),';
// אם האתר המקורי השתנה והקטע לא נמצא - הקוד נשאר כמו שהוא, והעדכון יופיע בפתיחה הבאה.
export const patchSyncHook = (js) =>
  js.split(LIST).length === 2 ? js.replace(LIST, () => LIST + '__set=window.__setPlaylists=D,') : js;
