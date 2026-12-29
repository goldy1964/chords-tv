// מודיע ל-jam-list.js על מצב הג'אם: אין, מארח (leader) או משתתף (follower), הקוד, ומה המארח מנגן.
const JAM = '(0,v.useEffect)(()=>{b.current=_},[_]);';
// אם האתר המקורי השתנה והקטע לא נמצא, הקוד נשאר כמו שהוא: הג'אם עובד כרגיל, בלי הפלייליסט.
export const patchJam = (js) => (js.split(JAM).length === 2
  ? js.replace(JAM, () => '(0,v.useEffect)(()=>{b.current=_,window.__jam=_,window.__jamChanged?.()},[_]);') : js);
