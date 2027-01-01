// מהירות, והמשך עבודה כשאתר האקורדים או האינטרנט נופלים.
// כל בקשה ל-/api/proxy עוברת כאן: תשובה טובה נשארת בזיכרון של הדף הפתוח, ושתי בקשות זהות בו-זמנית הופכות לאחת.
// הזיכרון נמחק כשסוגרים את האתר. לא נשמר עותק קבוע של שירים: תנאי השימוש של אתרי האקורדים לא מתירים.
// הפונקציה נשלחת כטקסט לדף ורצה לפני הקוד של האתר, לכן היא לא משתמשת בשום דבר מחוץ לה.
function fast() {
  const MAX = 80, LIMIT = 30000, SEARCH_AGE = 6 * 3600e3;
  const real = window.fetch.bind(window), saved = new Map(), running = new Map(), shapes = {};
  const PROXY = /^(?:https?:\/\/[^/]+)?\/api\/proxy\?/;
  const wanted = (u) => { try { return new URL(u, location.href).searchParams.get('url') || ''; } catch (e) { return ''; } };
  const host = (u) => { try { return new URL(u).hostname.replace(/^(www|tabs)\./, ''); } catch (e) { return ''; } };
  const isSearch = (u) => /\/(resultsSimple|search\.php)\?/.test(u);
  const copy = (r) => new Response(r.text, { status: 200, headers: r.headers });
  const sleep = (ms) => new Promise((go) => setTimeout(go, ms));

  async function once(full) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), LIMIT);
    try {
      const r = await real(full, { signal: stop.signal });
      const text = await r.text(), headers = { 'content-type': r.headers.get('content-type') || 'text/plain; charset=utf-8' };
      const at = r.headers.get('x-final-url');
      if (at) headers['x-final-url'] = at;
      return { ok: r.ok && !!text, status: r.status, text, headers, at: Date.now() };
    } finally { clearTimeout(t); }
  }
  async function load(full, url) {
    let r;
    try { r = await once(full); } catch (e) { // האינטרנט קרס לרגע, או שלא הגיעה תשובה: ניסיון אחד נוסף
      await sleep(1200);
      r = await once(full);
    }
    if (r.ok) {
      saved.delete(url);
      saved.set(url, r);
      while (saved.size > MAX) saved.delete(saved.keys().next().value);
    }
    return r;
  }
  function get(full, url) {
    const have = saved.get(url);
    if (have && (!isSearch(url) || Date.now() - have.at < SEARCH_AGE)) return Promise.resolve(have);
    if (!running.has(url)) {
      const p = load(full, url);
      running.set(url, p);
      const done = () => running.delete(url);
      p.then(done, done);
    }
    // תשובה ישנה עדיפה על שגיאה
    return running.get(url).then((r) => (!r.ok && have ? have : r), (e) => { if (have) return have; throw e; });
  }
  window.fetch = function (input, init) {
    const full = typeof input === 'string' ? input : input instanceof URL ? input.href : '';
    if (!PROXY.test(full) || (init && init.method && init.method !== 'GET')) return real(input, init);
    const url = wanted(full), signal = init && init.signal;
    if (!url) return real(input, init);
    shapes[host(url)] = full;
    shapes.any = full;
    const answer = get(full, url).then((r) => (r.ok ? copy(r) : new Response(r.text, { status: r.status === 200 ? 502 : r.status, headers: r.headers })));
    if (!signal) return answer;
    return new Promise((ok, no) => {
      const stop = () => no(new DOMException('Aborted', 'AbortError'));
      if (signal.aborted) return stop();
      signal.addEventListener('abort', stop, { once: true });
      answer.then(ok, no);
    });
  };

  // ---------- הכנת השירים הבאים מראש ----------
  // אחד אחרי השני ובהפסקות, כדי לא להעמיס על אתרי האקורדים. אתר שענה "עמוס" מקבל דקה מנוחה.
  let turn = 0, rest = 0;
  window.__fast = {
    has: (url) => saved.has(url),
    ready: (urls) => urls.filter((u) => saved.has(u)).length,
    async prepare(urls, tell) {
      const mine = ++turn;
      for (const url of urls) {
        if (mine !== turn) return;
        const shape = shapes[host(url)] || shapes.any;
        if (!shape || saved.has(url)) continue;
        await sleep(Math.max(1500, rest - Date.now()));
        if (mine !== turn) return;
        const u = new URL(shape, location.href);
        u.searchParams.set('url', url);
        // אותו סדר ואותו קידוד כמו בבקשה של האתר, כדי שגם השמירה הקצרה בשרת תתאים
        const ua = u.searchParams.get('ua');
        const full = '/api/proxy?url=' + encodeURIComponent(url) + (ua ? '&ua=' + encodeURIComponent(ua) : '');
        try { const r = await get(full, url); if (r.status === 429 || r.status >= 500) rest = Date.now() + 60000; } catch (e) { await sleep(5000); }
        if (tell && mine === turn) tell();
      }
    },
    stop() { turn++; },
  };

  // האתר עצמו (בלי שירים) נפתח גם כשאין אינטרנט. רק בדפדפן: לאפליקציית האנדרואיד יש דרך משלה לטעון דפים.
  if (!window.ChordsTvApp && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}

export const FAST = `<script>try{(${fast})()}catch(e){}</script>`;
