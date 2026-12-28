// כל שיר בפלייליסט זוכר את ההגדרות שבחרו בו: טרנספוז, גרסה, גודל גופן, טורים, חזרות ואקורדים משוערים.
// (מהירות הגלילה כבר נשמרת לכל שיר על ידי האתר עצמו.) הדלתות שהאתר קורא להן מוגדרות ב-lib/song-settings.js.
// פלייליסט רגיל: הכול נשמר בתוך השיר שבפלייליסט, בשדה set.
// פלייליסט משותף: ב-set נמצאים הסולם והגרסה של כולם. מה שנגן משנה בזמן הנגינה נשמר רק אצלו (mySet),
// ומי שרשאי לערוך יכול ללחוץ "קבע סולם לכולם".
(function () {
  var make = window.ytParts && window.ytParts.make;
  if (!make) return;
  // מה שתלוי בגודל המסך נשמר בנפרד לטלוויזיה, לטלפון ולמחשב: שלושה טורים בטלוויזיה לא מתאימים לטלפון
  var SCREEN = { font: 1, cols: 1, adj: 1 };
  function device() { return window.__tvUI ? 'tv' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'pc'; }
  function read(key, empty) { try { return JSON.parse(localStorage.getItem(key)) || empty; } catch (e) { return empty; } }
  function lists() { var l = read('playlists', []); return Array.isArray(l) ? l : []; }
  function sharing(id) { return (read('shared', {}).lists || {})[id]; }

  // השיר שמתנגן עכשיו מפלייליסט: ההגדרות של כולם (all), שלי (my), והגרסה שצריכה להיות מוצגת
  function look(at) {
    var p = at && lists().filter(function (x) { return x.id === at.id; })[0], s = p && p.songs[at.index];
    if (!s) return null;
    var list = sharing(at.id), all = s.set || {}, my = list ? read('mySet', {})[at.id + '|' + s.url] || {} : {};
    return { id: at.id, url: s.url, list: list, all: all, my: my, common: all.v || s.url, version: my.v || all.v || s.url };
  }
  function key(x) { // הטרנספוז שייך לגרסה מסוימת, ולכן זה של כולם תופס רק אם מוצגת הגרסה של כולם
    return x.my.key !== undefined ? x.my.key : x.version === x.common ? x.all.key : undefined;
  }

  var seen = null, waiting = null, timer = 0; // seen = מה שמוצג עכשיו, כדי לדעת מה השתנה
  function store() {
    clearTimeout(timer);
    var x = waiting;
    waiting = null;
    if (!x) return;
    if (x.list) saveMine(x, x.next); else saveSong(x, x.next);
    paint();
  }
  function saveMine(x, set) {
    var my = read('mySet', {});
    if (set) my[x.id + '|' + x.url] = set; else delete my[x.id + '|' + x.url];
    localStorage.setItem('mySet', JSON.stringify(my));
  }
  function saveSong(x, set) {
    var next = lists().map(function (p) {
      if (p.id !== x.id) return p;
      return Object.assign({}, p, { songs: p.songs.map(function (s) { return s.url === x.url ? Object.assign({}, s, { set: set }) : s; }) });
    });
    localStorage.setItem('playlists', JSON.stringify(next)); // כמו שמירה רגילה של האתר
    if (window.__setPlaylists) window.__setPlaylists(next);
  }
  function split(change, set) {
    var out = Object.assign({}, set), d = device();
    for (var name in change) {
      if (SCREEN[name]) { out[d] = Object.assign({}, out[d]); out[d][name] = change[name]; } else out[name] = change[name];
    }
    return out;
  }

  window.__songSet = function (url, name) {
    if (waiting) store();
    var x = look(window.__playing);
    if (!x || x.version !== url) return undefined;
    if (name === 'key') return key(x);
    var part = function (set) { return SCREEN[name] ? (set[device()] || {})[name] : set[name]; };
    if (part(x.my) !== undefined) return part(x.my);
    return SCREEN[name] && x.list && !x.list.mine ? undefined : part(x.all); // הגופן והטורים של הבעלים לא מתאימים למסך של נגן אחר
  };
  // base = הטרנספוז שבו השיר נפתח באתר כשלא בחרו כלום. setKey = משנה את הטרנספוז על המסך.
  window.__keepSong = function (url, now, base, setKey) {
    var same = seen && seen.url === url, before = same ? seen.now : null, change = {}, any = false;
    seen = { url: url, now: now, first: same ? seen.first : now, base: base, setKey: setKey };
    if (before) for (var name in now) if (now[name] !== before[name]) { change[name] = now[name]; any = true; }
    var x = any && (waiting || look(window.__playing));
    if (x && (waiting || x.version === url)) {
      x.next = split(change, x.next || (x.list ? x.my : x.all));
      waiting = x;
      clearTimeout(timer);
      timer = setTimeout(store, 400); // כמה לחיצות ברצף על + נשמרות פעם אחת, כדי לא להאט את הטלוויזיה
    }
    paint();
  };
  window.__songVersion = function (id, index) {
    if (waiting) store();
    seen = null;
    var x = look({ id: id, index: index });
    return x && x.version;
  };
  window.__pickVersion = function (url) {
    if (waiting) store();
    var x = look(window.__playing);
    if (!x || x.version === url) return;
    var set = Object.assign({}, x.list ? x.my : x.all, { v: url });
    delete set.key;
    if (x.list) saveMine(x, set); else saveSong(x, set);
  };
  // מה שהנגן שינה בשיר שפתוח עכשיו, בשביל הוספה לפלייליסט
  window.__songNow = function (url) {
    if (!seen || seen.url !== url) return {};
    var change = {}, any = false;
    for (var name in seen.now) if (seen.now[name] !== seen.first[name]) { change[name] = seen.now[name]; any = true; }
    return any ? { set: split(change, {}) } : {};
  };
  window.addEventListener('pagehide', store);
  document.addEventListener('visibilitychange', function () { if (document.hidden) store(); });

  // ---------- פלייליסט משותף: הסולם שלי מול הסולם של כולם ----------
  function toCommon() {
    store();
    var x = look(window.__playing);
    if (!x) return;
    var my = Object.assign({}, x.my), other = x.version !== x.common;
    delete my.key;
    delete my.v;
    saveMine(x, my);
    if (other) { seen = null; window.__openSong(x.common); return; }
    seen.setKey(x.all.key !== undefined ? x.all.key : seen.base);
    seen.now = Object.assign({}, seen.now, { key: x.all.key !== undefined ? x.all.key : seen.base }); // לא שינוי של הנגן
    paint();
  }
  function forAll() {
    store();
    var x = look(window.__playing);
    if (!x || !seen) return;
    var my = Object.assign({}, x.my), all = Object.assign({}, x.all, { key: seen.now.key });
    if (x.version === x.url) delete all.v; else all.v = x.version;
    delete my.key;
    delete my.v;
    saveSong(x, all);
    saveMine(x, my);
    paint();
  }
  function paint() {
    var row = document.querySelector('.song-page .pills-top');
    if (!row) return;
    var x = look(window.__playing), want = [];
    if (x && x.list && seen && x.version === seen.url) {
      var common = x.all.key !== undefined ? x.all.key : seen.base;
      if (x.version !== x.common || seen.now.key !== common) {
        want.push(['ss-back', '↩ לסולם של כולם', toCommon]);
        if (x.list.mine || x.list.mode === 'all') want.push(['ss-all', '👥 קבע סולם לכולם', forAll]);
      }
    }
    ['ss-all', 'ss-back'].forEach(function (cls) {
      var old = row.querySelector('.' + cls), w = want.filter(function (z) { return z[0] === cls; })[0];
      if (old && !w) {
        var had = old === document.activeElement;
        old.remove();
        if (had) { var plus = document.querySelector('[aria-label="טרנספוז למעלה"]'); if (plus) plus.focus({ preventScroll: true }); }
      }
      if (!old && w) {
        var b = make('button', 'pill ' + cls, w[1]);
        b.addEventListener('click', w[2]);
        row.prepend(b);
      }
    });
  }
  new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true });
})();
