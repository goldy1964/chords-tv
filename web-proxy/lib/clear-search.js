// כפתור "נקה חיפוש" בתוך תיבת החיפוש, בטלוויזיה ובטלפון.
// מוחק בלחיצה אחת את הטקסט ואת התוצאות, עוצר חיפוש שעוד רץ, ומחזיר את הסימון לתיבה.
// מופיע רק כשיש מה לנקות. שיר פתוח נשאר פתוח.
// בנוסף: ✕ בכל שורה ברשימת התוצאות, שמסיר רק אותה. חיפוש חדש מחזיר את כל השורות.
// אין לנו את קוד המקור של האתר, לכן מוסיפים את הכפתורים לקטעים מדויקים בקובץ הבנוי שלו.

// הסימן הוא ציור ולא התו ✕: לפי התו הזה כפתור "חזור" בשלט (tv.js) מזהה כפתורי סגירה ולוחץ עליהם.
const CSS =
  '.search-pill input::-webkit-search-cancel-button{display:none}' + // ה-x הקטן של הדפדפן, שמוחק רק את הטקסט
  '.search-pill .clear-search{flex:none;align-items:center;gap:5px;min-height:34px;padding:6px 9px;border-radius:999px;font:inherit;font-size:14px;white-space:nowrap;cursor:pointer}' +
  '@media(max-width:699px){.search-pill .clear-search span{display:none}}' + // בטלפון אין מקום למילים
  '@media(min-width:700px){.search-pill .clear-search{background:#ffffff24;padding-inline:10px 12px;margin-inline-end:4px}}' +
  '.group-card{overflow:hidden}' +
  '.results .g-row>button.g-remove{flex:none;width:46px;justify-content:center;gap:0;padding:0;border-radius:0;background:var(--surface-2);color:var(--muted);border-inline-start:1px solid var(--bg);cursor:pointer}';

export const CLEAR_SEARCH_HEAD = `<style>${CSS}</style>`;

// משתני האתר: e/t הטקסט, n/r התוצאות, a מילות החיפוש שלהן, g מונה החיפושים,
// d הודעת "מחפש…", p שגיאה, h הערה מתחת לתיבה, E תיבת החיפוש.
const STATE = 'function ki(){let[e,t]=(0,v.useState)(``),[n,r]=(0,v.useState)(null),[i,a]=(0,v.useState)(``),[o,s]=(0,v.useState)(null),' +
  '[c,l]=(0,v.useState)(null),[u,d]=(0,v.useState)(null),[f,p]=(0,v.useState)(null),[m,h]=(0,v.useState)(null),g=(0,v.useRef)(0),';
const SUBMIT = '(0,O.jsx)(`button`,{type:`submit`,disabled:!!u,"aria-label":`חפש`';
const cross = (size) =>
  '(0,O.jsx)(`svg`,{viewBox:`0 0 24 24`,width:`' + size + '`,height:`' + size + '`,"aria-hidden":!0,children:' +
  '(0,O.jsx)(`path`,{d:`M5 5l14 14M19 5L5 19`,stroke:`currentColor`,strokeWidth:`3`,strokeLinecap:`round`})})';
const CLEAR = 'g.current++,t(``),r(null),a(``),p(null),h(null),d(e=>e===`מחפש…`?null:e)';
// הלוגו "אקורדים" (וגם "חזור" בשלט, שלוחץ עליו): ממסך התוצאות חוזרים למסך הבית. משיר או מהפלייליסטים - כמו קודם.
const LOGO = 'className:`brand`,onClick:Ne,';
const LOGO_HOME = 'className:`brand`,onClick:()=>{document.querySelector(`.song-page,.pl-view`)?Ne():(' + CLEAR + ',Ne())},';
const BUTTON =
  '(e||n)&&(0,O.jsxs)(`button`,{type:`button`,className:`clear-search`,"aria-label":`נקה חיפוש`,' +
  'onClick:()=>{' + CLEAR + ',E.current?.focus({preventScroll:!0})},children:[' +
  cross(16) + ',' +
  '(0,O.jsx)(`span`,{children:`נקה חיפוש`})]}),';

// שורות התוצאות. ye = הרשימה, ve = שורה אחת, i = כל השירים, o/s = שני חלקי הרשימה.
// השורות שהוסרו נשמרות מחוץ לרשימה, כדי שלא יחזרו כשפותחים שיר וחוזרים. חיפוש חדש מאפס אותן.
// הסימון של השלט עובר לשורה הבאה, ואם אין - לקודמת, ואם לא נשארו שורות - לתיבת החיפוש.
const ROWS = [
  ['function ve({g:e,picks:t,onOpen:n}){', 'function ve({g:e,picks:t,onOpen:n,onRemove:x}){'],
  ['children:r?`▴`:`▾`})]})]}),r&&(0,O.jsx)(ge,',
    'children:r?`▴`:`▾`})]}),(0,O.jsx)(`button`,{type:`button`,className:`g-remove`,"aria-label":`הסר שורה: ${e.title}`,onClick:t=>x(e.id,t.currentTarget),children:' +
    cross(15) + '})]}),r&&(0,O.jsx)(ge,'],
  ['let[r]=(0,v.useState)(fe),i=', 'let[r]=(0,v.useState)(fe),[G,H]=(0,v.useState)(()=>window.__goneRows||[]),' +
    'X=(e,t)=>{let n=[...document.querySelectorAll(`.g-remove`)],r=n.indexOf(t);' +
    '(n[r+1]||n[r-1]||document.querySelector(`.search-pill input`))?.focus({preventScroll:!0}),H(window.__goneRows=[...G,e])},i='],
  ['a=ue(i),o=a?i.filter(e=>e.artist===a&&e.relevance===0):[],s=i.filter(e=>!o.includes(e)),',
    'a=ue(i),z=i.filter(e=>!G.includes(e.id)),o=a?z.filter(e=>e.artist===a&&e.relevance===0):[],s=z.filter(e=>!o.includes(e)),'],
  ['(0,O.jsx)(ve,{g:e,picks:r,onOpen:n},e.id)', '(0,O.jsx)(ve,{g:e,picks:r,onOpen:n,onRemove:X},e.id)'],
  ['children:`לא נמצאו תוצאות`}),', 'children:`לא נמצאו תוצאות`}),i.length>0&&z.length===0&&(0,O.jsx)(`div`,{className:`status`,children:`הסרת את כל השורות. חיפוש חדש יחזיר אותן.`}),'],
  ['let i=++g.current,c=({results:e,errors:t,pending:o})=>', 'window.__goneRows=[];let i=++g.current,c=({results:e,errors:t,pending:o})=>'],
];

const once = (s, part) => s.split(part).length === 2;

// אם האתר המקורי השתנה והקטעים לא נמצאו - מחזיר את הקוד כמו שהוא.
export function patchClearSearch(js) {
  if (once(js, STATE) && once(js, SUBMIT)) js = js.replace(SUBMIT, () => BUTTON + SUBMIT);
  if (once(js, STATE) && once(js, LOGO)) js = js.replace(LOGO, () => LOGO_HOME);
  if (ROWS.every(([from]) => once(js, from))) for (const [from, to] of ROWS) js = js.replace(from, () => to);
  return js;
}
