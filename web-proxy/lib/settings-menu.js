// גלגל ההגדרות בבר העליון, ליד הלב של הפלייליסטים. המסך שנפתח ממנו: הקובץ settings.js.
// מה שעבר להגדרות (תצוגה, צבע אקורדים) יורד מהתפריט הצדדי. "הפלייליסטים שלי" נפתח מהלב.
// אין לנו את קוד המקור של האתר, לכן מחליפים קטעים מדויקים בקובץ הבנוי שלו.

const CSS =
  '.settings-btn{color:inherit;background:0 0;border:0;flex-direction:column;flex-shrink:0;align-items:center;gap:2px;padding:3px 7px;margin:-3px -4px;font-size:11px;display:flex;cursor:pointer}' +
  // "יציאה מהאפליקציה" (tv.js) נשאר אחרון, גם כשהאתר מוסיף לתפריט שורות של ג'אם פעיל
  '.menu-panel .tv-exit{order:9}' +
  '@media(max-width:560px){.settings-btn span{display:none}}';

export const SETTINGS_HEAD = `<style>${CSS}</style>`;

// משתני האתר: S/te התצוגה (dark/light), C/ne צבע האקורדים, oi רשימת הצבעים, li צבעי ברירת המחדל, We שורות התפריט.
const MENU = 'let We=[{icon:`🔍`';
const PLAYLISTS = '{icon:`📋`,label:`הפלייליסטים שלי`,hint:se.length?`${se.length} פלייליסטים`:`יצירה ועריכה`,onClick:Ie},';
const LOOK = ',S===`dark`?{icon:`☀️`,label:`תצוגה בהירה`,hint:`רקע לבן, טקסט כהה`,onClick:()=>te(`light`)}:' +
  '{icon:`🌙`,label:`תצוגה כהה`,hint:`רקע כהה, נוח בבמה חשוכה`,onClick:()=>te(`dark`)},' +
  '{icon:`🎨`,label:`צבע אקורדים`,hint:oi.find(e=>e.id===C)?.name,onClick:()=>re(!0)}]';
const HEART = '(0,O.jsx)(`span`,{children:`הפלייליסטים שלי`})]})';
const GEAR = '(0,O.jsxs)(`button`,{className:`settings-btn`,"aria-label":`הגדרות`,onClick:()=>window.__openSettings?.(),children:[' +
  '(0,O.jsx)(`svg`,{viewBox:`0 0 24 24`,width:`26`,height:`26`,"aria-hidden":!0,children:(0,O.jsx)(`path`,{d:`' +
  'M19.4 13a7.6 7.6 0 0 0 0-2l2-1.600-2-3.400-2.400 1a7.500 7.500 0 0 0-1.700-1L15 3.500h-4l-.4 2.500a7.500 7.500 0 0 0-1.700 1l-2.400-1-2 3.400 2 1.600a7.600 7.600 0 0 0 0 2l-2 1.600 2 3.400 2.400-1a7.500 7.500 0 0 0 1.700 1l.4 2.500h4l.4-2.500a7.500 7.500 0 0 0 1.700-1l2.400 1 2-3.400zM13 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z' +
  '`,transform:`translate(-1)`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinejoin:`round`})}),' +
  '(0,O.jsx)(`span`,{children:`הגדרות`})]})';

const STEPS = [
  [MENU, 'window.__settings={theme:S,setTheme:te,color:C,setColor:ne,colors:oi,plain:li};' + MENU],
  [PLAYLISTS, ''],
  [LOOK, ']'],
  [HEART, HEART + ',' + GEAR],
];

// אם האתר המקורי השתנה ואחד הקטעים לא נמצא - לא נוגעים בכלום, והתפריט הצדדי נשאר עם כל השורות.
export const patchSettings = (js) =>
  STEPS.every(([from]) => js.split(from).length === 2) ? STEPS.reduce((out, [from, to]) => out.replace(from, () => to), js) : js;
