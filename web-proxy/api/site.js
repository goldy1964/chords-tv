// מציג את אתר האקורדים המקורי (מ-Firebase) דרך הכתובת שלנו ב-Vercel,
// ומחליף בקוד שלו את כתובת השרת המתווך הישן והחסום בשרת החדש שלנו (/api/proxy).
import { TV_HEAD, patchTvLayout } from '../lib/tv-layout.js';
import { CLEAR_SEARCH_HEAD, patchClearSearch } from '../lib/clear-search.js';
import { WHATS_NEW } from '../lib/whats-new.js';
import { MENU_LEFT } from '../lib/menu-left.js';
import { SETTINGS_HEAD, patchSettings } from '../lib/settings-menu.js';
import { patchSyncHook } from '../lib/sync-hook.js';
import { patchSongSettings } from '../lib/song-settings.js';
import { ADD_SONG_HEAD, patchAddSong } from '../lib/add-song.js';
import { patchJam } from '../lib/jam-hook.js';
import { patchBusy } from '../lib/busy-hook.js';
import { FAST } from '../lib/fast.js';

const ORIGIN = 'https://chords-app-db8b6.web.app';
const OLD_PROXY = 'https://chords-proxy.tommer1999.workers.dev';
const NEW_PROXY = '/api/proxy';
// תוספת שלנו לאתר: חיפוש תוך כדי הקלדה (הקוד עצמו בקובץ live-search.js)
const LIVE_SEARCH = '<script src="/live-search.js" defer></script>' +
  // לשונית Backing Track בתפריט הצדדי (הקוד בקובץ backing-track.js)
  '<script src="/backing-track.js" defer></script>' +
  // כפתור קריוקי במסך השיר (הקוד בקובץ karaoke.js, אחרי backing-track.js שהוא נשען עליו)
  '<script src="/karaoke.js" defer></script>' +
  // סנכרון פלייליסטים עם חשבון Google (הקובץ sync.js, גם הוא נשען על backing-track.js)
  '<script src="/sync.js" defer></script>' +
  // פלייליסטים משותפים בין כל הנגנים (הקובץ shared.js, נשען על sync.js)
  '<script src="/shared.js" defer></script>' +
  // מסך ההגדרות (הקובץ settings.js, נשען על backing-track.js ועל sync.js)
  '<script src="/settings.js" defer></script>' +
  // ייבוא רשימת שירים במסך הפלייליסטים (הקובץ import-list.js, גם הוא נשען על backing-track.js)
  // קריאת פלייליסט מ-Spotify, בשביל הייבוא (הקובץ spotify.js, חייב להיות לפני import-list.js)
  '<script src="/spotify.js" defer></script>' +
  '<script src="/import-list.js" defer></script>' +
  // קוד לסריקה לכל שיר ולכל פלייליסט, ותת-תפריט הפלייליסטים בתפריט הצדדי (הקובץ codes.js, אחרי import-list.js ו-shared.js)
  '<script src="/codes.js" defer></script>' +
  // קישור לשיר ב-Spotify בתיבת החיפוש, בלי התחברות (הקובץ spotify-song.js)
  '<script src="/spotify-song.js" defer></script>' +
  // הערות בפלייליסטים, והסולם וההגדרות שכל שיר זוכר (שניהם נשענים על backing-track.js ועל shared.js)
  '<script src="/notes.js" defer></script><script src="/song-settings.js" defer></script>' +
  // הפלייליסט שהמארח מציג למשתתפי הג'אם (הקובץ jam-list.js, נשען על backing-track.js)
  '<script src="/jam-list.js" defer></script>' +
  // הודעה ברורה כשאתר האקורדים עמוס ושיר לא נפתח (הקובץ busy.js, נשען על backing-track.js)
  '<script src="/busy.js" defer></script>' +
  // מטרונום וכיוון כלי נגינה (הקובץ tools.js, נשען על backing-track.js), ורווח בין אקורדים צמודים (הקובץ chord-gap.js)
  '<script src="/tools.js" defer></script><script src="/chord-gap.js" defer></script>' +
  // מצב הופעה (הקובץ stage.js) ומסך הבית (הקובץ home.js, אחרי song-settings.js ו-stage.js). הגופנים בתיקייה fonts/
  '<script src="/stage.js" defer></script><script src="/home.js" defer></script>' +
  // "שירים דומים" במסך השיר (הקובץ similar.js, נשען על import-list.js)
  '<script src="/similar.js" defer></script>' +
  // ניווט חכם: חזרה ללחיצה האחרונה ולמקום הגלילה, צעד אחד בכל "חזור" (הקובץ nav-back.js)
  '<script src="/nav-back.js" defer></script>';
// "מספר גרסה" שנוסף לכתובת של קובצי הקוד, כדי שמכשירים ששמרו גרסה ישנה יטענו את החדשה. מעלים אותו בכל שינוי בקוד.
const VERSION = '?fit=17';
// קובצי הקוד קוראים זה לזה בשמם. הכתובת חייבת להיות זהה בכולם, כולל מספר הגרסה: אחרת הדפדפן טוען
// את האתר פעם שנייה, ומסך השיר נסגר (כך קרה בלחיצה על "שמור כ-PDF").
const versionImports = (js) => js
  .replace(/\b(from|import\()(["'`])(\.\/[\w.-]+\.js)\2/g, (_, how, q, file) => how + q + file + VERSION + q)
  .replace(/"(assets\/[\w.-]+\.js)"/g, (_, file) => `"${file}${VERSION}"`); // רשימת הקבצים לטעינה מוקדמת
// פונקציית התאמת הגופן לטורים, כפי שהיא באתר המקורי, ובגרסה מהירה עם אותה תוצאה
const FIT_SLOW = 'function lt(e,t,n,r,i,a){let o=(e.clientWidth-t*(a-1))/a;for(let t=n;t>=r;t-=.5){e.style.fontSize=`${t}pt`;let n=e.scrollWidth>e.clientWidth+2,r=i&&[...e.querySelectorAll(`.tab-row`)].some(e=>e.scrollWidth>o+1);if(!n&&!r)return t}return 0}';
const FIT_FAST = 'function lt(e,t,n,r,i,a){let o=(e.clientWidth-t*(a-1))/a,f=s=>{e.style.fontSize=`${s}pt`;return!(e.scrollWidth>e.clientWidth+2)&&!(i&&[...e.querySelectorAll(`.tab-row`)].some(e=>e.scrollWidth>o+1))},K=Math.floor((n-r)*2+1e-9);if(K<0)return 0;let C=window.__fitC||(window.__fitC={}),k=[a,n,r,i?1:0,t,e.clientWidth,e.clientHeight,e.className,e.getElementsByTagName(`*`).length].join(`|`),P=C[k];if(P===-1)return 0;if(P&&f(P))return P;if(!f(n-K*.5)){C[k]=-1;return 0}let hi=-1,lo=K;while(lo-hi>1){let m=(lo+hi)>>1;f(n-m*.5)?lo=m:hi=m}if(lo>K)return 0;C[k]=n-lo*.5;return n-lo*.5}';

export default async function handler(req, res) {
  const path = '/' + String(req.query.path || '');
  const qs = new URLSearchParams(req.query);
  qs.delete('path');
  const target = ORIGIN + path + (qs.toString() ? '?' + qs : '');
  try {
    const r = await fetch(target, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
    const type = r.headers.get('content-type') || 'application/octet-stream';
    res.status(r.status);
    res.setHeader('Content-Type', type);
    const cc = r.headers.get('cache-control');
    // ברשת של Vercel הקבצים נשמרים מוכנים ליד המשתמש, עד הפרסום הבא שלנו. אם האתר המקורי לא עונה, ממשיכים עם מה ששמור.
    const keep = /html/.test(type) ? 's-maxage=300, stale-while-revalidate=604800, stale-if-error=604800' : 's-maxage=86400, stale-while-revalidate=604800, stale-if-error=604800';
    if (r.ok) res.setHeader('Cache-Control', (cc && !/no-store|private|no-cache/.test(cc) ? cc.replace(/,?\s*s-maxage=\d+/g, '') : 'public, max-age=0') + ', ' + keep);
    else res.setHeader('Cache-Control', 'no-store');
    if (/javascript|html|json|text/.test(type)) {
      let body = await r.text();
      body = body.split(OLD_PROXY).join(NEW_PROXY);
      if (/html/.test(type)) {
        body = body.replace(/<head[^>]*>/i, (m) => m + FAST); // לפני הקוד של האתר, כי הוא עוטף את הבקשות שלו
        body = body.replace('</head>', () => TV_HEAD + CLEAR_SEARCH_HEAD + SETTINGS_HEAD + ADD_SONG_HEAD + LIVE_SEARCH + MENU_LEFT + WHATS_NEW + '</head>');
        // כתובת חדשה לקובץ הקוד של האתר, כדי שמכשירים ששמרו את הגרסה הישנה (האיטית) יטענו את המתוקנת
        body = body.replace(/(src="\/assets\/[^"]+\.js)"/, `$1${VERSION}"`);
      }
      // האצת חלוקה לטורים בסטרימרים חלשים: האתר מחפש גודל גופן מתאים בצעדים של חצי נקודה
      // (עד ~50 מדידות של כל השיר - 7-9 שניות בטלוויזיה). מחליפים בחיפוש בינארי (~6 מדידות), אותה תוצאה.
      if (/javascript/.test(type)) body = versionImports(patchBusy(patchJam(patchAddSong(patchSongSettings(patchSettings(patchSyncHook(patchClearSearch(patchTvLayout(body.split(FIT_SLOW).join(FIT_FAST))))))))));
      return res.send(body);
    }
    return res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    return res.status(502).send('site fetch failed: ' + e.message);
  }
}
