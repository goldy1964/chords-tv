// מציג את אתר האקורדים המקורי (מ-Firebase) דרך הכתובת שלנו ב-Vercel,
// ומחליף בקוד שלו את כתובת השרת המתווך הישן והחסום בשרת החדש שלנו (/api/proxy).
const ORIGIN = 'https://chords-app-db8b6.web.app';
const OLD_PROXY = 'https://chords-proxy.tommer1999.workers.dev';
const NEW_PROXY = '/api/proxy';
// תוספת שלנו לאתר: חיפוש תוך כדי הקלדה (הקוד עצמו בקובץ live-search.js)
const LIVE_SEARCH = '<script src="/live-search.js" defer></script>';
// פונקציית התאמת הגופן לטורים, כפי שהיא באתר המקורי, ובגרסה מהירה עם אותה תוצאה
const FIT_SLOW = 'function lt(e,t,n,r,i,a){let o=(e.clientWidth-t*(a-1))/a;for(let t=n;t>=r;t-=.5){e.style.fontSize=`${t}pt`;let n=e.scrollWidth>e.clientWidth+2,r=i&&[...e.querySelectorAll(`.tab-row`)].some(e=>e.scrollWidth>o+1);if(!n&&!r)return t}return 0}';
const FIT_FAST = 'function lt(e,t,n,r,i,a){let o=(e.clientWidth-t*(a-1))/a,f=s=>{e.style.fontSize=`${s}pt`;return!(e.scrollWidth>e.clientWidth+2)&&!(i&&[...e.querySelectorAll(`.tab-row`)].some(e=>e.scrollWidth>o+1))},K=Math.floor((n-r)*2+1e-9);if(f(n))return n;if(K<1||!f(n-K*.5))return 0;let lo=K,hi=0;while(lo-hi>1){let m=(lo+hi)>>1;f(n-m*.5)?lo=m:hi=m}f(n-lo*.5);return n-lo*.5}';

export default async function handler(req, res) {
  const path = '/' + String(req.query.path || '');
  const qs = new URLSearchParams(req.query);
  qs.delete('path');
  const target = ORIGIN + path + (qs.toString() ? '?' + qs : '');
  try {
    const r = await fetch(target, { redirect: 'follow' });
    const type = r.headers.get('content-type') || 'application/octet-stream';
    res.status(r.status);
    res.setHeader('Content-Type', type);
    const cc = r.headers.get('cache-control');
    if (cc) res.setHeader('Cache-Control', cc);
    if (/javascript|html|json|text/.test(type)) {
      let body = await r.text();
      body = body.split(OLD_PROXY).join(NEW_PROXY);
      if (/html/.test(type)) {
        body = body.replace('</head>', LIVE_SEARCH + '</head>');
        // כתובת חדשה לקובץ הקוד של האתר, כדי שמכשירים ששמרו את הגרסה הישנה (האיטית) יטענו את המתוקנת
        body = body.replace(/(src="\/assets\/[^"]+\.js)"/, '$1?fit=2"');
      }
      // האצת חלוקה לטורים בסטרימרים חלשים: האתר מחפש גודל גופן מתאים בצעדים של חצי נקודה
      // (עד ~50 מדידות של כל השיר - 7-9 שניות בטלוויזיה). מחליפים בחיפוש בינארי (~6 מדידות), אותה תוצאה.
      if (/javascript/.test(type)) body = body.split(FIT_SLOW).join(FIT_FAST);
      return res.send(body);
    }
    return res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    return res.status(502).send('site fetch failed: ' + e.message);
  }
}
