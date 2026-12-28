// כפתור "נקה חיפוש" בתוך תיבת החיפוש, בטלוויזיה ובטלפון.
// מוחק בלחיצה אחת את הטקסט ואת התוצאות, עוצר חיפוש שעוד רץ, ומחזיר את הסימון לתיבה.
// מופיע רק כשיש מה לנקות. שיר פתוח נשאר פתוח.
// אין לנו את קוד המקור של האתר, לכן מוסיפים את הכפתור לקטע מדויק בקובץ הבנוי שלו.

// הסימן הוא ציור ולא התו ✕: לפי התו הזה כפתור "חזור" בשלט (tv.js) מזהה כפתורי סגירה ולוחץ עליהם.
const CSS =
  '.search-pill input::-webkit-search-cancel-button{display:none}' + // ה-x הקטן של הדפדפן, שמוחק רק את הטקסט
  '.search-pill .clear-search{flex:none;align-items:center;gap:5px;min-height:34px;padding:6px 9px;border-radius:999px;font:inherit;font-size:14px;white-space:nowrap;cursor:pointer}' +
  '@media(max-width:699px){.search-pill .clear-search span{display:none}}' + // בטלפון אין מקום למילים
  '@media(min-width:700px){.search-pill .clear-search{background:#ffffff24;padding-inline:10px 12px;margin-inline-end:4px}}';

export const CLEAR_SEARCH_HEAD = `<style>${CSS}</style>`;

// משתני האתר: e/t הטקסט, n/r התוצאות, a מילות החיפוש שלהן, g מונה החיפושים,
// d הודעת "מחפש…", p שגיאה, h הערה מתחת לתיבה, E תיבת החיפוש.
const STATE = 'function ki(){let[e,t]=(0,v.useState)(``),[n,r]=(0,v.useState)(null),[i,a]=(0,v.useState)(``),[o,s]=(0,v.useState)(null),' +
  '[c,l]=(0,v.useState)(null),[u,d]=(0,v.useState)(null),[f,p]=(0,v.useState)(null),[m,h]=(0,v.useState)(null),g=(0,v.useRef)(0),';
const SUBMIT = '(0,O.jsx)(`button`,{type:`submit`,disabled:!!u,"aria-label":`חפש`';
const BUTTON =
  '(e||n)&&(0,O.jsxs)(`button`,{type:`button`,className:`clear-search`,"aria-label":`נקה חיפוש`,' +
  'onClick:()=>{g.current++,t(``),r(null),a(``),p(null),h(null),d(e=>e===`מחפש…`?null:e),E.current?.focus({preventScroll:!0})},children:[' +
  '(0,O.jsx)(`svg`,{viewBox:`0 0 24 24`,width:`16`,height:`16`,"aria-hidden":!0,children:' +
  '(0,O.jsx)(`path`,{d:`M5 5l14 14M19 5L5 19`,stroke:`currentColor`,strokeWidth:`3`,strokeLinecap:`round`})}),' +
  '(0,O.jsx)(`span`,{children:`נקה חיפוש`})]}),';

const once = (s, part) => s.split(part).length === 2;

// אם האתר המקורי השתנה והקטעים לא נמצאו - מחזיר את הקוד כמו שהוא.
export function patchClearSearch(js) {
  if (!once(js, STATE) || !once(js, SUBMIT)) return js;
  return js.replace(SUBMIT, () => BUTTON + SUBMIT);
}
