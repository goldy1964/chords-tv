// הודעת "מה חדש": מופיעה פעם אחת בפתיחת האפליקציה אחרי עדכון של האתר, בטלוויזיה ובטלפון.
// את הנוסח מעדכנים בקובץ news.js.
import { NEWS } from './news.js';

const CSS =
  '#whats-new{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:#000b}' +
  '#whats-new>div{display:flex;flex-direction:column;box-sizing:border-box;width:min(560px,100%);max-height:100%;padding:22px 24px;border-radius:18px;' +
  'background:var(--surface);color:var(--text);border:1px solid var(--pill-border);box-shadow:0 12px 40px #0008}' +
  '#whats-new h2{margin:0 0 12px;font-size:24px}' +
  '#whats-new ul{margin:0 0 20px;padding-inline-start:22px;overflow-y:auto;font-size:18px;line-height:1.5}' +
  '#whats-new li+li{margin-top:8px}' +
  '#whats-new button{flex:none;align-self:center;min-width:160px;padding:12px 28px;border:0;border-radius:999px;background:var(--pill-main);color:#121214;font:bold 18px system-ui,sans-serif}' +
  // בטלוויזיה הכפתור מסומן כבר בפתיחה, לפני הלחיצה הראשונה בשלט
  '#whats-new.tv button:focus{outline:4px solid var(--text)!important;outline-offset:4px!important;border-radius:999px!important}';

// הפונקציה נשלחת כטקסט לדף, לכן היא לא משתמשת בשום דבר מחוץ לה.
function whatsNew(news, css) {
  const KEY = 'whatsNewSeen';
  let tv = false;
  try { tv = / TV$/.test(window.ChordsTvApp.model()); } catch (e) { /* לא באפליקציה */ }
  // נכנסו מקישור לשיר, לפלייליסט או לג'אם - לא מפריעים. ההודעה תופיע בפתיחה הרגילה הבאה.
  if (location.search || location.hash) return;

  let seen;
  try { seen = localStorage.getItem(KEY); } catch (e) { return; } // אי אפשר לזכור - עדיף לא להציג בכל פתיחה
  const mine = (entry) => (tv ? entry.tv : entry.phone) || [];
  const last = news.findIndex((entry) => entry.id === seen);
  // מי שדילג על כמה עדכונים רואה את כולם. בפעם הראשונה מוצג רק העדכון האחרון.
  const fresh = last < 0 ? news.filter((entry) => mine(entry).length).slice(0, 1) : news.slice(0, last);
  const lines = fresh.flatMap(mine);
  if (!lines.length) return;

  let box = null, button = null, list = null, before = null;

  function open() {
    document.head.appendChild(document.createElement('style')).textContent = css;
    box = document.createElement('div');
    box.id = 'whats-new';
    box.dir = 'rtl';
    if (tv) box.className = 'tv';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'whats-new-title');
    const card = box.appendChild(document.createElement('div'));
    const title = card.appendChild(document.createElement('h2'));
    title.id = 'whats-new-title';
    title.textContent = '🎵 מה חדש';
    list = card.appendChild(document.createElement('ul'));
    for (const line of lines) list.appendChild(document.createElement('li')).textContent = line;
    button = card.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = 'הבנתי';
    // לפי המילה "סגור" כפתור "חזור" בשלט (tv.js) יודע לסגור את ההודעה
    button.setAttribute('aria-label', 'הבנתי, סגור');
    button.addEventListener('click', close);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    before = document.activeElement;
    document.body.appendChild(box);
    button.focus({ preventScroll: true });
  }

  function close() {
    if (!box) return;
    try { localStorage.setItem(KEY, news[0].id); } catch (e) { /* תופיע שוב בפתיחה הבאה */ }
    box.remove();
    box = null;
    // הסימון חוזר למקומו. בטלוויזיה, אם עוד לא היה סימון, הוא עומד על תיבת החיפוש כמו תמיד במסך הבית.
    let back = before && before !== document.body && document.contains(before) ? before : null;
    if (!back && tv) back = document.querySelector('input[type=search]');
    if (back) back.focus({ preventScroll: true });
  }

  // מחזיר true אם המקש טופל כאן. כל עוד ההודעה פתוחה, המקשים לא מגיעים לדף שמאחוריה.
  function onKey(key) {
    if (!box) return false;
    if (key === 'Enter' || key === ' ' || key === 'Escape' || key === 'GoBack' || key === 'BrowserBack') close();
    else {
      if (key === 'ArrowDown') list.scrollTop += 80;
      if (key === 'ArrowUp') list.scrollTop -= 80;
      button.focus({ preventScroll: true });
    }
    return true;
  }
  window.addEventListener('keydown', (e) => {
    if (onKey(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  // בטלוויזיה האפליקציה שולחת את מקשי השלט ישר ל-__chordsTvNav (tv.js), שנטען אחרי הדף.
  // עוטפים אותו פעם אחת. אחרת OK היה גם סוגר את ההודעה וגם מקפיץ את הסימון לכפתור התפריט.
  const hook = setInterval(() => {
    const nav = window.__chordsTvNav;
    if (!nav) return;
    clearInterval(hook);
    window.__chordsTvNav = function (key) { if (!onKey(key)) return nav.apply(this, arguments); };
  }, 50);
  if (!tv) clearInterval(hook);

  // מחכים שמסך הבית יופיע. אם המשתמש כבר התחיל לחפש או פתח שיר - לא קופצים לו באמצע.
  const until = Date.now() + 20000;
  const wait = setInterval(() => {
    const search = document.querySelector('input[type=search]');
    if (!search && Date.now() < until) return;
    clearInterval(wait);
    if (search && !search.value && !document.querySelector('.song-page,.results-wrap,.pl-view,.menu-layer.open,.bt:not([hidden])')) open();
  }, 100);
}

const inScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

export const WHATS_NEW = `<script>try{(${whatsNew})(${inScript(NEWS)},${inScript(CSS)})}catch(e){}</script>`;
