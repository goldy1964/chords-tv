// סידור הכפתורים בעמוד השיר, בכל המכשירים (עד 29.12.2026 - רק בטלוויזיה). הסימון של השלט - רק בטלוויזיה.
//  * כמה טורים: כפתור העימוד עובר מהפס התחתון אל בין "טורים" ל"טרנספוז".
//  * טור אחד: שורת הגלילה עוברת מהפס התחתון אל מעל שורת הטורים.
// אין לנו את קוד המקור של האתר, לכן מחליפים קטעים מדויקים בקובץ הבנוי שלו.

// האפליקציה מדווחת על סוג המכשיר דרך ChordsTvApp.model(): "... | TV" או "... | phone".
// השורה נשארת עם השם pills-bottom, כי קוד השלט (tv.js) מוצא לפיו את כפתורי הגלילה.
// לכל תיבה צבע משלה, רק במסגרת.
const COLORS = {
  '.pills-tv>:nth-child(1)': '#ffc629', // גלילה
  '.pills-tv>:nth-child(2)': '#2fd4e6', // מהירות
  '.pills-tv>:nth-child(3)': '#ff6b5e', // הקש קצב
  '.pill-cols': '#5b96ff', // טורים
  '.pill:has([aria-label="עמוד הבא"])': '#3ddc84', // עמוד
  '.pill:has([aria-label="טרנספוז למטה"])': '#ff9f43', // טרנספוז
  '.pill:has([aria-label="הגדל גופן"])': '#ff7ac0', // גופן
};
const BAR = 'html.tv-keys .song-page .pills ';
const FRAMES =
  // מבטל כאן את המסגרת הכתומה הרגילה של קוד השלט (tv.js)
  `${BAR}.pill button:focus,${BAR}button.pill:focus{outline:none!important;border-radius:999px!important}` +
  `${BAR}.pill:focus-within,${BAR}button.pill:focus{border-color:var(--c);box-shadow:0 0 0 3px var(--c)!important}` +
  // הכפתור עצמו בתוך התיבה (למשל + או "עמוד הבא"): עיגול באותו צבע
  `${BAR}.pill-group button:focus{box-shadow:inset 0 0 0 3px var(--c),inset 0 0 0 5px var(--bg)!important}` +
  // "גלילה" צהוב בעצמו, לכן יש רווח כהה בינו לבין המסגרת
  `${BAR}button.pill-main:focus{border-color:var(--bg);box-shadow:0 0 0 2px var(--bg),0 0 0 5px var(--c)!important}` +
  // מקום למסגרת, כדי שלא תיחתך בקצה השורה
  '.song-page .pills{padding-inline:6px;margin-inline:-6px}.song-page .pills-top{padding-block:6px}' +
  '.sticky-controls .pills-tv{padding-bottom:5px}.sticky-controls .pills-view{padding-block:8px}';

const LAYOUT =
  '.pills-bottom.pills-tv{position:static;padding:6px 0 0;background:none;border:0;-webkit-backdrop-filter:none;backdrop-filter:none}' +
  '.pills-bottom.pills-tv>:first-child{margin-inline-start:0}.pills-bottom.pills-tv>:last-child{margin-inline-end:0}' +
  '.sticky-controls.stuck .pills-tv{padding-top:10px;padding-inline-start:56px}' +
  '.pills-view [aria-disabled=true]{opacity:.35}';
// בכל המכשירים: לכל תיבה צבע משלה, והוא מופיע במסגרת רק בתיבה שנמצאים בה (בקשת המשתמש, 29.12.2026):
// במחשב - כשהעכבר עליה, בטלפון - בתיבה האחרונה שנגעו בה, בטלוויזיה - כשהשלט עליה (FRAMES).
const OURS = ':not(.ss-all,.ss-back)'; // הכפתורים של song-settings.js נוספים בסוף השורה
const TOP_COLORS = {
  '.pills-top>.pill': '#4fd8d0', // חזרות: פתוחות/סגורות
  '.pills-top>.kr-open+.pill': '#b8dc4a', // פלייליסט
  '.pills-top>.pill:nth-last-child(2)': '#57b8ff', // הדפסה
  '.pills-top>.pill:last-child': '#ff7d7d', // PDF
  [`.pills-top>.pill:nth-last-child(2 of ${OURS})`]: '#57b8ff', // הדפסה, כשיש אחריה כפתורי סולם
  [`.pills-top>.pill:nth-last-child(1 of ${OURS})`]: '#ff7d7d',
  '.pills-top>.pill.ss-back': '#c9bfff',
  '.pills-top>.pill.ss-all': '#ff9f43',
  '.pills-top>.pill.pill-versions': '#a78bfa', // גרסה אחרת
  '.pills-top>.pill.kr-open': '#f27be0', // קריוקי
};
const HERE = '.song-page .pills>.pill:not(.pill-note)';
const ring = (at) =>
  at.map((x) => `html:not(.tv-keys) ${HERE}${x}`).join() + '{border-color:var(--c);box-shadow:inset 0 0 0 1.5px var(--c)}' +
  // "גלילה" צהוב בעצמו, לכן יש קו כהה בינו לבין המסגרת
  at.map((x) => `html:not(.tv-keys) .song-page .pills>.pill.pill-main${x}`).join() + '{border-color:var(--c);box-shadow:inset 0 0 0 1.5px var(--c),inset 0 0 0 3.5px var(--bg)}';
const EVERY_BOX =
  '.song-page .pill{--c:#ffb340}' +
  Object.entries({ ...TOP_COLORS, ...COLORS, '.pill-info': '#ffe08a' /* קאפו */ })
    .map(([box, color]) => `.song-page ${box}{--c:${color}}`).join('') +
  `@media(hover:hover){${ring([':hover', ':focus-visible', ':has(:focus-visible)'])}}` +
  `@media(hover:none){${ring([':active', ':focus', ':focus-within'])}}`;
const CSS =
  // השורות שנשארות בראש המסך תמיד גלויות: מעבר ביניהן בשלט לא מקפיץ את השיר
  '.sticky-controls.stuck *{scroll-margin:0}' +
  '.song-page .song-info a{scroll-margin-top:130px}' +
  FRAMES;

// הסימון של השלט עובר לבד לכפתור שמשמש בזמן הנגינה: "עמוד הבא" כשיש כמה טורים, "גלילה" בטור אחד.
// קורה כשנפתח שיר וכשבוחרים מספר טורים. כל לחיצה נוספת בשלט מבטלת, כדי לא לחטוף את הסימון מהמשתמש.
// הפונקציה נשלחת כטקסט לדף, לכן היא לא משתמשת בשום דבר מחוץ לה.
function autoFocus() {
  let presses = 0, wrapped = null, timer = null, song = null;
  const target = () => document.querySelector('.song-body.page-view')
    ? document.querySelector('.pills-view [aria-label="עמוד הבא"]')
    : document.querySelector('.pills-tv button');
  function countPresses() {
    const nav = window.__chordsTvNav;
    if (!nav || nav === wrapped) return;
    wrapped = window.__chordsTvNav = function () { presses++; return nav.apply(this, arguments); };
  }
  function moveToPlayControl() {
    countPresses();
    const before = presses, until = Date.now() + 4000;
    clearInterval(timer);
    // ממשיכים כמה שניות: בטלוויזיה איטית הכפתור מופיע באיחור, וקוד השלט מזיז את הסימון אחרי פתיחת מסך
    timer = setInterval(() => {
      if (presses !== before || Date.now() > until) return clearInterval(timer);
      const el = target();
      if (el && document.activeElement !== el) el.focus({ preventScroll: true });
    }, 100);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.pill-cols button')) moveToPlayControl();
  }, true);
  setInterval(() => {
    countPresses();
    const now = document.querySelector('.song-page');
    if (now && now !== song) moveToPlayControl();
    song = now;
  }, 200);
}

export const TV_HEAD =
  `<style>${LAYOUT}${EVERY_BOX}</style>` +
  '<script>try{if(/\\| TV$/.test(window.ChordsTvApp.model())){window.__tvUI=true;' +
  'document.head.appendChild(document.createElement("style")).textContent=' + JSON.stringify(CSS) + ';(' + autoFocus + ')()}}catch(e){}</script>';

const BAR_START = '(!E||Oe.of>1)&&(0,O.jsxs)(`div`,{className:`pills pills-bottom`';
const BAR_END = ',u&&(0,O.jsx)(hr,';
const PAGER_START = 'E&&Oe.of>1&&(0,O.jsxs)(`span`';
const PAGER_END = ',!p&&!E&&(0,O.jsx)(`button`';
const AFTER_COLUMNS = '"aria-pressed":T===e,children:e},e))]}),';
const VIEW_ROW = '(0,O.jsxs)(`div`,{className:`pills pills-view`';
const BAR_HEIGHT = '?.offsetHeight||62';

const once = (s, part) => s.split(part).length === 2;

// מחזיר את הקוד עם הסידור החדש. אם האתר המקורי השתנה והקטעים לא נמצאו - מחזיר אותו כמו שהוא.
export function patchTvLayout(js) {
  if (![BAR_START, AFTER_COLUMNS, VIEW_ROW, BAR_HEIGHT].every((p) => once(js, p))) return js;
  const start = js.indexOf(BAR_START);
  const end = js.indexOf(BAR_END, start);
  if (end < 0) return js;
  const bar = js.slice(start, end);
  const from = bar.indexOf(PAGER_START);
  const to = bar.indexOf(PAGER_END, from);
  if (from < 0 || to < 0) return js;
  // בעמוד הראשון/האחרון הכפתור נשאר "חי" (ולחיצה עליו לא עושה כלום), כדי שהסימון בשלט
  // לא יקפוץ לטרנספוז ולחיצה נוספת על OK לא תשנה את הסולם בטעות.
  const pager = bar.slice(from, to).replaceAll('disabled:', '"aria-disabled":');
  const scrollRow = (bar.slice(0, from) + bar.slice(to + 1))
    .replace('(!E||Oe.of>1)&&', '!E&&')
    .replace('pills pills-bottom', 'pills pills-bottom pills-tv');
  return (js.slice(0, start) + '!1' + js.slice(end))
    .replace(AFTER_COLUMNS, () => AFTER_COLUMNS + pager + ',')
    .replace(VIEW_ROW, () => scrollRow + ',' + VIEW_ROW)
    .replace(BAR_HEIGHT, '?.offsetHeight||0');
}
