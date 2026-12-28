// סנכרון הפלייליסטים וקצב השירים בין מכשירים, דרך חשבון Google.
// הכול ממשיך להישמר במכשיר כמו תמיד. מי שהתחבר - יש לו גם עותק בחשבון, וכל מכשיר מתעדכן ממנו.
// העיצוב והכלים (מסך מלא, כותרת, כפתור סגירה) משותפים עם backing-track.js, שנטען לפני הקובץ הזה.
(function () {
  var app = window.ChordsTvApp, model = '';
  try { model = app.model(); } catch (e) { app = null; } // לא באפליקציה: דפדפן רגיל
  var tv = / TV$/.test(model);

  try { localStorage.getItem('playlists'); } catch (e) { return; } // אין זיכרון במכשיר - אין מה לסנכרן

  // ---------- המידע במכשיר ----------
  var writing = false; // אנחנו עצמנו כותבים עכשיו, זה לא שינוי של המשתמש
  function read(key, empty) {
    try { return JSON.parse(localStorage.getItem(key)) || empty; } catch (e) { return empty; }
  }
  function write(key, value) {
    writing = true;
    try { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } finally { writing = false; }
  }
  // פלייליסטים של נגנים אחרים שהמשתמש הוסיף אליו (shared.js). הם שמורים ליד שלו במכשיר, אבל לא שייכים לחשבון שלו.
  function foreign() {
    var all = read('shared', {}).lists || {}, out = {};
    for (var id in all) if (!all[id].mine) out[id] = true;
    return out;
  }
  // המכשיר נותק או עבר לחשבון אחר: מה ששייך לאחרים יורד ממנו, ומה ששייך למשתמש נשאר
  function forgetShared(keepMySet) {
    var notMine = foreign(), list = read('playlists', []), keep = list.filter(function (p) { return !notMine[p.id]; });
    localStorage.removeItem('shared');
    if (!keepMySet) localStorage.removeItem('mySet');
    if (keep.length !== list.length) setPlaylists(keep);
  }
  function setPlaylists(list) {
    write('playlists', list);
    if (window.__setPlaylists) window.__setPlaylists(list);
  }
  function local() {
    var list = read('playlists', []), bpm = {}, notMine = foreign();
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i), n = Number(localStorage.getItem(k));
      if (k.indexOf('bpm:') === 0 && k.length > 4 && n >= 30 && n <= 240) bpm[k.slice(4)] = Math.round(n);
    }
    return { pl: Array.isArray(list) ? list.filter(function (p) { return p && p.id && Array.isArray(p.songs) && !notMine[p.id]; }) : [], bpm: bpm, my: read('mySet', {}) };
  }
  function apply(now, next) {
    if (!samePl(now.pl, next.pl)) {
      var notMine = foreign();
      setPlaylists(next.pl.concat(read('playlists', []).filter(function (p) { return notMine[p.id]; })));
    }
    for (var url in next.bpm) if (next.bpm[url] !== now.bpm[url]) write('bpm:' + url, String(next.bpm[url]));
    if (!sameMy(now.my, next.my)) write('mySet', next.my);
  }

  // ---------- איחוד ----------
  // base = המצב בסנכרון האחרון, mine = המכשיר הזה, theirs = החשבון. לפי base יודעים מי שינה מה:
  // מה שהשתנה בצד אחד מתקבל, ומה שהשתנה בשני הצדדים מתאחד. אם צד אחד מחק והשני שינה - לא מוחקים.
  function sameList(a, b) {
    return a === b || !!(a && b && a.name === b.name && (a.note || '') === (b.note || '') && sameSongs(a.songs, b.songs));
  }
  function sameSongs(a, b) {
    return a.length === b.length && a.every(function (s, i) { return s.url === b[i].url && sameSong(s, b[i]); });
  }
  function samePl(a, b) {
    return a.length === b.length && a.every(function (p, i) { return p.id === b[i].id && sameList(p, b[i]); });
  }
  function sameBpm(a, b) {
    var k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every(function (u) { return a[u] === b[u]; });
  }
  function byId(list) {
    var m = {};
    list.forEach(function (p) { m[p.id] = p; });
    return m;
  }
  function has(songs, url) { return songs.some(function (s) { return s.url === url; }); }
  // ההערה (note) וההגדרות (set) של שיר. הסולם שייך לגרסה, לכן שניהם יחד הם פריט אחד.
  function parts(set) {
    var out = {};
    set = set || {};
    if (set.key !== undefined || set.v) out.key = [set.key, set.v];
    ['repeats', 'inferred'].forEach(function (n) { if (set[n] !== undefined) out[n] = set[n]; });
    ['tv', 'phone', 'pc'].forEach(function (d) {
      ['font', 'cols', 'adj'].forEach(function (n) { if (set[d] && set[d][n] !== undefined) out[d + '.' + n] = set[d][n]; });
    });
    return out;
  }
  function whole(p) {
    var set = {};
    for (var n in p) {
      var at = n.split('.');
      if (n === 'key') { if (p.key[0] !== undefined) set.key = p.key[0]; if (p.key[1]) set.v = p.key[1]; }
      else if (at[1]) { set[at[0]] = set[at[0]] || {}; set[at[0]][at[1]] = p[n]; }
      else set[n] = p[n];
    }
    return Object.keys(set).length ? set : undefined;
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function stamp(set) { // אותן הגדרות נותנות אותו טקסט, בלי קשר לסדר שבו נשמרו
    var p = parts(set);
    return JSON.stringify(Object.keys(p).sort().map(function (n) { return [n, p[n]]; }));
  }
  function sameSong(a, b) { return (a.note || '') === (b.note || '') && stamp(a.set) === stamp(b.set); }
  function sameMy(a, b) {
    var k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every(function (at) { return b[at] && stamp(a[at]) === stamp(b[at]); });
  }
  function joinSet(base, mine, theirs) {
    var b = parts(base), m = parts(mine), t = parts(theirs), out = {};
    [t, m].forEach(function (o) {
      for (var n in o) { var pick = same(m[n], b[n]) ? t[n] : m[n]; if (pick !== undefined) out[n] = pick; }
    });
    return whole(out);
  }
  function joinMy(base, mine, theirs) {
    var out = {};
    [theirs, mine].forEach(function (o) {
      for (var at in o) { var set = joinSet(base[at], mine[at], theirs[at]); if (set) out[at] = set; }
    });
    return out;
  }
  function song(songs, url) { return songs.filter(function (s) { return s.url === url; })[0]; }
  function sameUrls(a, b) { return a.length === b.length && a.every(function (s, i) { return s.url === b[i].url; }); }
  function joinSongs(base, mine, theirs) {
    var list = sameUrls(mine, base) ? theirs : sameUrls(theirs, base) ? mine
      : theirs.filter(function (s) { return has(mine, s.url) || !has(base, s.url); })
        .concat(mine.filter(function (s) { return !has(theirs, s.url) && !has(base, s.url); }));
    return list.map(function (s) {
      var m = song(mine, s.url), t = song(theirs, s.url), b = song(base, s.url) || {};
      if (!m || !t || sameSong(m, t)) return s;
      return { url: s.url, title: s.title, artist: s.artist, note: (m.note || '') !== (b.note || '') ? m.note : t.note, set: joinSet(b.set, m.set, t.set) };
    });
  }
  function joinOne(base, mine, theirs) {
    if (sameList(mine, theirs)) return mine;
    if (base && sameList(mine, base)) return theirs;
    if (base && sameList(theirs, base)) return mine;
    if (!mine || !theirs) return mine || theirs;
    var b = base || { name: theirs.name, songs: [] };
    return {
      id: mine.id, name: mine.name !== b.name ? mine.name : theirs.name, note: (mine.note || '') !== (b.note || '') ? mine.note : theirs.note,
      songs: joinSongs(b.songs, mine.songs, theirs.songs), addedAt: Math.max(mine.addedAt || 0, theirs.addedAt || 0),
    };
  }
  function merge(base, mine, theirs) {
    var b = byId(base.pl), m = byId(mine.pl), t = byId(theirs.pl), pl = [], bpm = {};
    var ids = theirs.pl.concat(mine.pl).map(function (p) { return p.id; });
    ids.filter(function (id, i) { return ids.indexOf(id) === i; }).forEach(function (id) {
      // אותו פלייליסט בדיוק, שנשמר בנפרד בשני מכשירים לפני החיבור הראשון - פעם אחת מספיקה
      if (m[id] && !t[id] && !b[id] && theirs.pl.some(function (p) { return !b[p.id] && sameList(p, m[id]); })) return;
      var p = joinOne(b[id], m[id], t[id]);
      if (p) pl.push(p);
    });
    [theirs.bpm, mine.bpm].forEach(function (o) {
      for (var u in o) bpm[u] = u in mine.bpm && (!(u in theirs.bpm) || mine.bpm[u] !== base.bpm[u]) ? mine.bpm[u] : theirs.bpm[u];
    });
    return { pl: pl, bpm: bpm, my: joinMy(base.my || {}, mine.my || {}, theirs.my || {}) };
  }

  // ---------- מול השרת ----------
  function call(path, body) {
    var o = { credentials: 'same-origin', cache: 'no-store' };
    if (body) {
      o.method = 'POST';
      o.headers = { 'Content-Type': 'application/json', 'X-Chords': '1' };
      o.body = JSON.stringify(body);
    }
    return fetch('/api/' + path, o);
  }
  var EMPTY = { v: 0, pl: [], bpm: {}, my: {} };
  var running = null, again = false, timer = 0, lastTry = 0, touched = Date.now(), state = '';
  function signedIn() { return /(^|; )chords_on=1/.test(document.cookie); }
  function account() { return read('syncBase', null); } // המצב בסנכרון האחרון, והחשבון שאליו הוא שייך

  function sync() {
    if (!signedIn()) return Promise.resolve(false);
    if (running) { again = true; return running; }
    lastTry = Date.now();
    clearTimeout(timer);
    running = step(0).then(function (ok) {
      show(ok ? 'ok' : 'out');
      if (ok && window.__chordsShared) window.__chordsShared.sync(); // אחרי החשבון שלי - גם הפלייליסטים המשותפים
      return ok;
    }, function () { show('error'); return false; })
      .then(function (ok) {
        running = null;
        if (again) { again = false; if (ok) return sync(); }
        return ok;
      });
    return running;
  }
  function step(tries) {
    var base = account();
    return call('sync' + (base ? '?v=' + base.v + '&u=' + base.uid : '')).then(function (r) {
      if (r.status === 204) return push(base, { v: base.v, data: base, email: base.email, name: decodeURIComponent(r.headers.get('X-Name') || ''), uid: base.uid }, tries);
      return answer(r, base, tries);
    });
  }
  function answer(r, base, tries) {
    if (r.status === 401) { localStorage.removeItem('syncBase'); forgetShared(); return false; } // נותק ממכשיר אחר. הפלייליסטים נשארים כאן.
    if (r.status !== 200 && r.status !== 409) throw new Error(r.status);
    return r.json().then(function (cloud) {
      if (base && base.uid !== cloud.uid) localStorage.removeItem('mySet'); // חשבון אחר: ההגדרות האישיות של הקודם לא עוברות אליו
      return push(base && base.uid === cloud.uid ? base : EMPTY, cloud, tries);
    });
  }
  function push(base, cloud, tries) {
    var now = local(), next = merge(base, now, cloud.data);
    apply(now, next);
    var save = function (v) {
      write('syncBase', { v: v, uid: cloud.uid, email: cloud.email, name: cloud.name, pl: next.pl, bpm: next.bpm, my: next.my });
      return true;
    };
    if (samePl(next.pl, cloud.data.pl) && sameBpm(next.bpm, cloud.data.bpm) && sameMy(next.my, cloud.data.my || {})) return save(cloud.v);
    return call('sync', { v: cloud.v, data: next }).then(function (r) {
      if (r.status === 200) return r.json().then(function (x) { return save(x.v); });
      if (tries > 4) throw new Error('busy');
      // מכשיר אחר שמר בדיוק עכשיו: מאחדים עם מה ששמר ומנסים שוב.
      // מה שכבר הוחל כאן נכלל ב-next, ולכן נקודת ההשוואה היא מה שהשרת הציג לנו קודם.
      return answer(r, { v: cloud.v, uid: cloud.uid, pl: cloud.data.pl, bpm: cloud.data.bpm, my: cloud.data.my }, tries + 1);
    });
  }

  // כל שמירה של האתר במכשיר עוברת כאן, וכך יודעים מיד שיש מה לשלוח
  var realSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    var mine = !writing && this === localStorage, before = mine && key === 'playlists' && read('playlists', []);
    var out = realSet.apply(this, arguments);
    if (mine && (key === 'playlists' || key === 'mySet' || String(key).indexOf('bpm:') === 0)) later();
    if (before && window.__chordsShared) window.__chordsShared.changed(before);
    return out;
  };
  function later() {
    clearTimeout(timer);
    timer = setTimeout(sync, 1500);
  }
  // שינוי בלשונית אחרת באותו דפדפן
  window.addEventListener('storage', function (e) {
    if (e.key === 'playlists' && window.__setPlaylists) window.__setPlaylists(read('playlists', []));
  });
  ['keydown', 'pointerdown', 'touchstart'].forEach(function (n) {
    window.addEventListener(n, function () { touched = Date.now(); }, true);
  });
  function wake() { if (!document.hidden && Date.now() - lastTry > 15000) sync(); }
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('focus', wake);
  window.addEventListener('online', sync);
  // כל עוד משתמשים במכשיר, בודקים פעם בדקה אם יש חדש ממכשיר אחר
  setInterval(function () { if (Date.now() - touched < 600000) wake(); }, 60000);

  // ---------- המסך ----------
  var make = window.ytParts.make, page, body, pairing = 0, back = null; // back = לאן חוזרים בסגירה, כשנפתח ממסך ההגדרות
  var CSS =
    '.sy{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:560px;margin:auto;padding-top:4vh;text-align:center;font-size:18px;line-height:1.5}' +
    '.sy h2{margin:0;font-size:26px}.sy p{margin:0}.sy small,.sy .sy-dim{color:var(--muted);font-size:15px}.sy a{color:inherit}' +
    '.bt .sy button,.sy .sy-google{box-sizing:border-box;width:min(340px,100%);padding:12px 22px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font:600 17px system-ui,sans-serif}' +
    '.bt .sy .sy-main{background:var(--pill-main);color:#141414;border-color:transparent}' +
    '.sy .sy-google{display:flex;align-items:center;justify-content:center;gap:10px;background:#fff;color:#1f1f1f;text-decoration:none}' +
    '.sy-code{direction:ltr;padding:6px 18px;border-radius:12px;background:var(--surface);font:700 32px ui-monospace,monospace;letter-spacing:5px}' +
    '.sy-login{max-width:760px;padding-top:0}.sy-ways{display:flex;gap:18px;width:100%}' +
    '.sy-way{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:10px;box-sizing:border-box;padding:18px 16px;border:1px solid #ffb34040;border-radius:22px;background:linear-gradient(#ffb3401f,#ffb34005)}' +
    '.sy-tv{gap:9px}.sy-tv .sy-way{padding:14px}.sy-tv .sy-way:first-child{flex:1.2;border:2px solid #ffb340;background:linear-gradient(#ffb34038,#ffb3400f)}.sy-tv .sy-qr{width:212px;height:212px}' +
    '.sy h3{margin:0;font-size:20px}.sy-way p{font-size:16px}.sy-act{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;margin:auto 0}.sy-addr{direction:ltr;font-size:18px;overflow-wrap:anywhere}' +
    '.sy-qr{flex:none;box-sizing:border-box;width:190px;height:190px;padding:12px;border-radius:16px;background:#fff;line-height:0}.sy-qr svg{width:100%;height:auto}' +
    '.sy-bar{display:flex;align-items:center;gap:8px;margin:10px 0 14px;padding:9px 14px;border-radius:12px;background:var(--surface);font-size:15px}' +
    '.sy-bar b{color:#3ddc84;white-space:nowrap}.sy-bar.bad b{color:#ffb340}' +
    '.menu-panel .sy-card{flex:none;display:flex;align-items:center;gap:8px;box-sizing:border-box;width:calc(100% - 20px);margin:4px 10px 10px;padding:11px;border:1px solid transparent;border-radius:14px;background:#ffffff12;color:inherit;border-color:#ffffff26;text-align:start;font:400 17px system-ui,sans-serif;cursor:pointer}' +
    '.sy-in{flex:none;padding:7px 12px;border-radius:999px;background:var(--pill-main);color:#141414;font-weight:700;font-size:15px}' +
    '.sy-hello{flex:1;min-width:0}.sy-hello b,.sy-hello small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sy-card:not(.in) b{font-size:14px;white-space:normal}.sy-hello small{margin-top:2px;opacity:.65;font-size:13px}' +
    '.sy-face{flex:none;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:#8884}.sy-card.in .sy-face,.sy-face.big{background:linear-gradient(135deg,#ffd968,#ff8a3c);color:#2a1600;font-weight:800}' +
    // השם של המשתמש, בזהב חם. במסך בהיר - גוון כהה יותר, כדי שייקרא היטב
    '.sy-name{color:#ffb340;background:linear-gradient(90deg,#ff9a3c,#ffd968);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}' +
    '[data-theme=light] .sy .sy-name{color:#b85600;background-image:linear-gradient(90deg,#a8390b,#c96a00)}' +
    '.menu-panel .sy-card.in{background:linear-gradient(270deg,#ffb34029,#ffb34008);border-color:#ffb34059}.sy-card.in b{font-size:18px}' +
    '.sy-hi{display:flex;flex-direction:column;align-items:center;gap:10px;box-sizing:border-box;width:100%;padding:30px 20px 26px;border:1px solid #ffb34059;border-radius:24px;background:radial-gradient(circle at 50% 0,#ffb3403d,#ffb34008 70%)}' +
    '.sy-hi h2{font-weight:600;font-size:24px}.sy-hi .sy-name{font:800 36px/1.25 system-ui,sans-serif;overflow-wrap:anywhere}' +
    '.sy .sy-me{padding:14px;gap:6px}.sy .sy-me .sy-name{font-size:28px;margin:0}.sy .sy-me .sy-face.big{width:56px;height:56px;font-size:26px}' +
    '.sy .sy-face.big{width:76px;height:76px;font-size:36px}' +
    '@media(max-width:699px){.sy-ways{flex-direction:column}.sy-act{margin:0}}@media print{.sy-bar{display:none}}';
  var G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';

  var FACE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M3 21c0-5 4-7.5 9-7.5s9 2.5 9 7.5z"/></svg>';

  function button(text, onClick, cls) {
    var b = make('button', cls || '', text);
    b.addEventListener('click', onClick);
    return b;
  }
  function fill() {
    body.className = 'sy';
    body.textContent = '';
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) body.appendChild(arguments[i]);
    var first = body.querySelector('.sy-main,button,a');
    if (first) first.focus({ preventScroll: true });
    menuHint(); // התפריט נשאר בדף גם כשהוא סגור, ולכן הברכה בו מתעדכנת אחרי התחברות והתנתקות
  }
  function open(onClose) {
    back = onClose || null;
    showPage();
    home();
  }
  function showPage() {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      body = make('div', 'sy');
      page.append(window.ytParts.head('', 'סגור סנכרון', close), body);
      document.body.appendChild(page);
    }
    page.hidden = false;
    window.ytParts.setBehind(true);
  }
  function close() {
    pairing++;
    page.hidden = true;
    window.ytParts.setBehind(false);
    if (back) return back();
    var menu = document.querySelector('.menu-btn');
    if (menu) menu.focus({ preventScroll: true });
  }
  // הודעת סיום: נסגרת לבד וחוזרים למסך הראשי. אם המשתמש כבר עבר למסך אחר - לא נוגעים.
  function done(title, text) {
    back = null;
    var here = ++pairing;
    fill(make('h2', '', title), make('p', '', text), button('סגור', close, 'sy-main'));
    setTimeout(function () { if (here === pairing && !page.hidden) close(); }, 4000);
  }
  function home() {
    if (signedIn()) mine(); else signIn();
  }

  // מסך ההתחברות: מייל וסיסמה בדף של Google, או סריקת ברקוד בטלפון. שתי הדרכים תמיד מוצגות יחד.
  // Google לא מרשה להתחבר מתוך אפליקציה, לכן שם עוברים לדפדפן, והאישור חוזר לכאן דרך הקוד.
  function signIn() {
    var mineNow = ++pairing;
    var mail = make('div', 'sy-way'), scan = make('div', 'sy-way'), ways = make('div', 'sy-ways');
    var act = make('div', 'sy-act'), qr = make('div', 'sy-qr'), code = make('div', 'sy-code', '···-···');
    mail.append(make('h3', '', tv ? '⌨️ בלי מצלמה?' : '✉️ מייל וסיסמה'), make('p', '', tv ? 'במחשב או בטלפון, פתח את הכתובת:' : 'בדף הכניסה המאובטח של Google.'), act);
    scan.append(make('h3', '', '📷 סריקת ברקוד'), make('p', '', app && !tv ? 'סרוק במצלמה של טלפון אחר, ואשר שם.' : 'סרוק במצלמת הטלפון, והתחבר שם.'), qr);
    if (tv) ways.append(scan, mail); else ways.append(mail, scan); // בטלוויזיה אין איפה להקליד סיסמה, לכן הברקוד ראשון
    var more = make('small', '', 'הסיסמה מוקלדת רק אצל Google, ולא נשמרת כאן. נשמרים השם, כתובת המייל, הפלייליסטים וקצב השירים. פלייליסט משותף עם אחרים רק אם תבחר בכך. ');
    if (!tv) {
      var link = make('a', '', 'מידע על פרטיות');
      link.href = '/privacy';
      more.appendChild(link);
    }
    if (!app) {
      var go = make('a', 'sy-google');
      go.href = '/api/auth/start';
      go.innerHTML = G;
      go.appendChild(make('span', '', 'התחברות עם Google'));
      act.appendChild(go);
    }
    fill(make('h2', '', 'התחברות לחשבון שלך'), ways, button(tv || signedIn() ? 'ביטול' : 'המשך בלי להתחבר', close), more);
    body.className = 'sy sy-login' + (tv ? ' sy-tv' : '');
    if (!tv) scan.append(make('small', '', 'ודא שזה הקוד שמופיע גם בטלפון:'), code);

    function again(text, label) {
      qr.replaceWith(make('p', '', text), button(label, signIn));
      code.textContent = '';
    }
    call('auth/pair', { device: app ? model.split('|')[0] : 'Computer' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (p) {
      if (mineNow !== pairing) return;
      code.textContent = p.code.slice(0, 3) + '-' + p.code.slice(3);
      qr.innerHTML = p.qr; // ציור הריבוע, מהשרת שלנו
      var addr = make('b', 'sy-addr', p.link.replace(/^https?:\/\//, '').split('?')[0]);
      if (tv) act.append(addr, make('p', '', 'הקלד שם את הקוד הזה, והתחבר עם המייל והסיסמה:'), code);
      else if (app && app.openBrowser) act.appendChild(button('התחברות בדפדפן', function () { app.openBrowser(p.link); }, 'sy-main'));
      else if (app) { // גרסה ישנה של האפליקציה, שלא יודעת לפתוח דפדפן
        var copy = button('העתק קישור', function () {
          navigator.clipboard.writeText(p.link).then(function () { copy.textContent = '✓ הועתק. עכשיו פתח דפדפן והדבק'; },
            function () { copy.textContent = 'לא הצלחתי להעתיק. הקלד את הכתובת'; });
        }, 'sy-main');
        act.append(copy, make('small', '', 'או הקלד בדפדפן את הכתובת הזו, ואז את הקוד:'), addr);
      }
      if (app && !tv) act.firstChild.focus({ preventScroll: true });
      var end = Date.now() + p.seconds * 1000;
      (function ask() {
        if (mineNow !== pairing) return;
        if (Date.now() > end) return again('תוקף הקוד הסתיים.', 'קוד חדש');
        call('auth/pair', { code: p.code, key: p.key }).then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; }).then(function (a) {
          if (mineNow !== pairing) return;
          if (a.state === 'gone') return again('תוקף הקוד הסתיים.', 'קוד חדש');
          if (a.state !== 'ok') return setTimeout(ask, 3000);
          fill(make('p', '', 'מחבר את המכשיר…'));
          var here = pairing;
          sync().then(function (ok) {
            if (here === pairing && !page.hidden) (ok ? welcome : mine)();
          });
        });
      })();
    }).catch(function () {
      if (mineNow === pairing) again('לא הצלחתי להכין ברקוד. בדוק את החיבור לאינטרנט.', 'נסה שוב');
    });
  }

  function mine() {
    pairing++;
    var a = account(), who = make('div', 'sy-hi sy-me');
    if (a) who.append(face(a, 'sy-face big'));
    who.append(make('h2', a && a.name ? 'sy-name' : '', a && a.name || 'החשבון שלי'), make('p', 'sy-dim', a ? a.email : ''), make('p', 'sy-state'));
    fill(who,
      // מי שהתחבר לפני שהתחלנו לבקש את השם: אישור אחד ב-Google, והשם מופיע בכל המכשירים שלו
      a && !a.name ? button('הצגת השם שלי מ-Google', function () {
        if (app) signIn(); else location.href = '/api/auth/start?again=1';
      }, 'sy-main') : null,
      button('סנכרן עכשיו', syncAndClose, a && !a.name ? '' : 'sy-main'),
      button('התנתק', askOut), button('מחיקת המידע שלי מהחשבון', askDelete));
    paint();
  }
  // ברכה חד-פעמית, מיד אחרי שהמכשיר התחבר. נסגרת לבד.
  function welcome() {
    back = null; // אחרי התחברות חוזרים ישר למסך הראשי
    var here = ++pairing, a = account() || {};
    var hi = make('div', 'sy-hi');
    hi.append(face(a, 'sy-face big'), make('h2', '', '🎉 ברכות על החיבור'));
    if (a.name) hi.append(make('div', 'sy-name', a.name));
    hi.append(make('p', 'sy-dim', a.email || ''));
    fill(hi, make('p', 'sy-state'), button('המשך', close, 'sy-main'));
    paint();
    setTimeout(function () { if (here === pairing && !page.hidden) close(); }, 5000);
  }
  // אחרי סנכרון מוצלח מציגים רגע את התוצאה וסוגרים לבד. אם נכשל, או שהמשתמש עבר בינתיים למסך אחר - לא סוגרים.
  function syncAndClose() {
    var here = pairing, line = body.querySelector('.sy-state');
    state = '';
    paint();
    sync().then(function (ok) {
      if (ok) setTimeout(function () { if (here === pairing && !page.hidden && line.isConnected) { back = null; close(); } }, 2500);
    });
  }
  function askOut() {
    fill(make('h2', '', 'להתנתק במכשיר הזה?'),
      make('p', '', 'הפלייליסטים יוסרו מהמכשיר הזה, אבל יישארו שמורים בחשבון ובשאר המכשירים. הם יחזרו לכאן כשתתחבר שוב.'),
      button('חזרה', mine, 'sy-main'), button('כן, התנתק', function () {
        fill(make('p', '', 'שומר ומתנתק…'));
        // קודם שומרים הכול בחשבון. בלי שמירה מוצלחת לא מסירים כלום.
        sync().then(function (ok) {
          if (!ok) throw new Error('not saved');
          return call('auth/logout', {});
        }).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          localStorage.removeItem('syncBase');
          localStorage.removeItem('shared');
          localStorage.removeItem('mySet');
          setPlaylists([]);
          done('התנתקת. להתראות!', 'הפלייליסטים שמורים בחשבון שלך, ויחזרו לכאן כשתתחבר שוב.');
        }).catch(function () { failed(askOut); });
      }));
  }
  function askDelete() {
    fill(make('h2', '', 'למחוק את המידע מהחשבון?'),
      make('p', '', 'העותק שנשמר אצלנו יימחק לתמיד, וכל המכשירים ינותקו. הפלייליסטים שלך שכבר נמצאים בכל מכשיר יישארו בו. מה ששיתפת יפסיק להיות משותף.'),
      button('חזרה', mine, 'sy-main'), button('כן, מחק', function () {
        fill(make('p', '', 'מוחק…'));
        call('auth/delete', {}).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          localStorage.removeItem('syncBase');
          forgetShared();
          done('המידע נמחק', 'הסנכרון כובה בכל המכשירים.');
        }).catch(function () { failed(askDelete); });
      }));
  }
  function failed(back) {
    fill(make('p', '', 'לא הצלחתי. בדוק את החיבור לאינטרנט ונסה שוב. שום דבר לא נמחק מהמכשיר.'), button('חזרה', back, 'sy-main'));
  }

  // ---------- מצב הסנכרון, במסך ובראש רשימת הפלייליסטים ----------
  function show(s) { state = s; paint(); bar(); menuHint(); }
  function paint() {
    var line = page && !page.hidden && body.querySelector('.sy-state');
    if (!line) return;
    if (state === 'out') return home();
    var a = account(), n = local().pl.length;
    body.querySelector('.sy-dim').textContent = a ? a.email : '';
    line.textContent = state === 'ok' ? '✓ הכול מעודכן: ' + (n === 1 ? 'פלייליסט אחד' : n + ' פלייליסטים')
      : state === 'error' ? 'אין חיבור כרגע. השינויים שמורים במכשיר ויסונכרנו בהמשך.' : 'מסנכרן…';
  }
  function bar() {
    var form = document.querySelector('.pl-view>.pl-new'), old = document.querySelector('.sy-bar');
    if (!form || !signedIn()) { if (old) old.remove(); return; }
    var bad = state === 'error', words = bad ? 'השינויים יסונכרנו כשיחזור החיבור' : 'עם חשבון Google שלך', label = bad ? 'אין חיבור' : '✓ מסונכרן';
    if (old && old.nextSibling === form && old.firstChild.textContent === label) return;
    if (old) old.remove();
    var el = make('div', 'sy-bar' + (bad ? ' bad' : ''));
    el.append(make('b', '', label), make('span', '', words));
    form.before(el);
  }
  function hint() { return signedIn() ? 'פועל עם חשבון Google' : 'התחברות עם Google'; }
  function menuHint() {
    var s = document.querySelector('.sy-open small');
    if (s && s.textContent !== hint()) s.textContent = hint();
    paintCard();
  }
  // הכרטיס שמעל "חיפוש": "שלום לך אורח/ת" עם "התחבר", ואחרי ההתחברות "שלום" והשם מחשבון Google.
  // מי שהתחבר לפני שהתחלנו לשמור את השם רואה רק את המייל, עד ההתחברות הבאה באחד המכשירים שלו.
  function face(a, cls) {
    var letter = (a.name || a.email || '').charAt(0).toUpperCase(), el = make('span', cls, letter);
    if (!letter) el.innerHTML = FACE;
    return el;
  }
  function paintCard() {
    var card = document.querySelector('.sy-card');
    if (!card) return;
    var on = signedIn(), a = on && account() || {}, mail = a.email || '', name = a.name || '', now = on + name + mail;
    if (card.dataset.now === now) return;
    card.dataset.now = now;
    card.className = 'sy-card' + (on ? ' in' : '');
    card.textContent = '';
    var text = make('span', 'sy-hello'), hello = make('b', '', on ? 'שלום ' : 'שלום לך אורח/ת');
    if (name) hello.appendChild(make('span', 'sy-name', name));
    text.append(hello, make('small', '', on ? mail || 'מחובר עם Google' : 'עם Google'));
    card.append(face(a, 'sy-face'), text);
    if (!on) card.append(make('span', 'sy-in', 'התחבר'));
  }
  function addMenuItem() {
    var panel = document.querySelector('.menu-panel');
    if (!panel || panel.querySelector('.sy-card')) return;
    if (!panel.querySelector('.menu-item')) return;
    // השורה "סנכרון בין מכשירים" נמצאת במסך ההגדרות (settings.js). בתפריט היא רק אם גלגל ההגדרות לא נוסף לאתר.
    var after = Array.prototype.filter.call(panel.querySelectorAll('.menu-item'), function (b) { return /הפלייליסטים שלי/.test(b.textContent); })[0];
    var b = make('button', 'menu-item sy-open'), label = make('span', 'menu-text', 'סנכרון בין מכשירים');
    label.appendChild(make('small', '', hint()));
    b.append(make('span', 'menu-icon', '🔄'), label);
    var card = make('button', 'sy-card');
    [b, card].forEach(function (x) {
      x.addEventListener('click', function () {
        panel.querySelector('.menu-head button').click();
        open();
      });
    });
    if (after) after.after(b);
    panel.querySelector('.menu-head').after(card);
    paintCard();
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(function () { addMenuItem(); bar(); }).observe(document.documentElement, { childList: true, subtree: true });
  addMenuItem();
  // בדפדפן ההתחברות מחזירה לדף הזה: מחוברים, אבל עוד לא היה סנכרון ראשון
  var justJoined = signedIn() && !account();
  sync().then(function (ok) {
    if (ok && justJoined && (!page || page.hidden)) { showPage(); welcome(); }
  });
  window.__chordsSync = {
    sync: sync, merge: merge, open: open, hint: hint, later: later, call: call, read: read, write: write, signedIn: signedIn,
    joinOne: joinOne, sameList: sameList, forgetShared: forgetShared,
  };
})();
