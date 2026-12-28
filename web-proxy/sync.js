// סנכרון הפלייליסטים וקצב השירים בין מכשירים, דרך חשבון Google.
// הכול ממשיך להישמר במכשיר כמו תמיד. מי שהתחבר - יש לו גם עותק בחשבון, וכל מכשיר מתעדכן ממנו.
// העיצוב והכלים (מסך מלא, כותרת, כפתור סגירה) משותפים עם backing-track.js, שנטען לפני הקובץ הזה.
(function () {
  var app = window.ChordsTvApp, model = '';
  try { model = app.model(); } catch (e) { app = null; } // לא באפליקציה: דפדפן רגיל
  var tv = / TV$/.test(model);

  // ---------- תקופת ניסיון ----------
  // עד שההתחברות נפתחת לכולם, הכפתור מופיע רק בטלוויזיות Sony BRAVIA ובמכשיר שנכנס פעם אחת לכתובת ‎/?sync=1
  try {
    if (/[?&]sync=1\b/.test(location.search)) localStorage.setItem('syncTrial', '1');
    if (!/BRAVIA/i.test(model) && localStorage.getItem('syncTrial') !== '1') return;
  } catch (e) { return; } // אין זיכרון במכשיר - אין מה לסנכרן

  // ---------- המידע במכשיר ----------
  var writing = false; // אנחנו עצמנו כותבים עכשיו, זה לא שינוי של המשתמש
  function read(key, empty) {
    try { return JSON.parse(localStorage.getItem(key)) || empty; } catch (e) { return empty; }
  }
  function write(key, value) {
    writing = true;
    try { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } finally { writing = false; }
  }
  function local() {
    var list = read('playlists', []), bpm = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i), n = Number(localStorage.getItem(k));
      if (k.indexOf('bpm:') === 0 && k.length > 4 && n >= 30 && n <= 240) bpm[k.slice(4)] = Math.round(n);
    }
    return { pl: Array.isArray(list) ? list.filter(function (p) { return p && p.id && Array.isArray(p.songs); }) : [], bpm: bpm };
  }
  function apply(now, next) {
    if (!samePl(now.pl, next.pl)) {
      write('playlists', next.pl);
      if (window.__setPlaylists) window.__setPlaylists(next.pl);
    }
    for (var url in next.bpm) if (next.bpm[url] !== now.bpm[url]) write('bpm:' + url, String(next.bpm[url]));
  }

  // ---------- איחוד ----------
  // base = המצב בסנכרון האחרון, mine = המכשיר הזה, theirs = החשבון. לפי base יודעים מי שינה מה:
  // מה שהשתנה בצד אחד מתקבל, ומה שהשתנה בשני הצדדים מתאחד. אם צד אחד מחק והשני שינה - לא מוחקים.
  function sameList(a, b) {
    return a === b || !!(a && b && a.name === b.name && sameSongs(a.songs, b.songs));
  }
  function sameSongs(a, b) {
    return a.length === b.length && a.every(function (s, i) { return s.url === b[i].url; });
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
  function joinSongs(base, mine, theirs) {
    if (sameSongs(mine, base)) return theirs;
    if (sameSongs(theirs, base)) return mine;
    return theirs.filter(function (s) { return has(mine, s.url) || !has(base, s.url); })
      .concat(mine.filter(function (s) { return !has(theirs, s.url) && !has(base, s.url); }));
  }
  function joinOne(base, mine, theirs) {
    if (sameList(mine, theirs)) return mine;
    if (base && sameList(mine, base)) return theirs;
    if (base && sameList(theirs, base)) return mine;
    if (!mine || !theirs) return mine || theirs;
    var b = base || { name: theirs.name, songs: [] };
    return {
      id: mine.id, name: mine.name !== b.name ? mine.name : theirs.name,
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
    return { pl: pl, bpm: bpm };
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
  var EMPTY = { v: 0, pl: [], bpm: {} };
  var running = null, again = false, timer = 0, lastTry = 0, touched = Date.now(), state = '';
  function signedIn() { return /(^|; )chords_on=1/.test(document.cookie); }
  function account() { return read('syncBase', null); } // המצב בסנכרון האחרון, והחשבון שאליו הוא שייך

  function sync() {
    if (!signedIn()) return Promise.resolve(false);
    if (running) { again = true; return running; }
    lastTry = Date.now();
    clearTimeout(timer);
    running = step(0).then(function (ok) { show(ok ? 'ok' : 'out'); return ok; }, function () { show('error'); return false; })
      .then(function (ok) {
        running = null;
        if (again) { again = false; if (ok) return sync(); }
        return ok;
      });
    return running;
  }
  function step(tries) {
    var base = account();
    return call('sync' + (base ? '?v=' + base.v : '')).then(function (r) {
      if (r.status === 204) return push(base, { v: base.v, data: base, email: base.email, uid: base.uid }, tries);
      return answer(r, base, tries);
    });
  }
  function answer(r, base, tries) {
    if (r.status === 401) { localStorage.removeItem('syncBase'); return false; } // נותק ממכשיר אחר. הפלייליסטים נשארים כאן.
    if (r.status !== 200 && r.status !== 409) throw new Error(r.status);
    return r.json().then(function (cloud) {
      return push(base && base.uid === cloud.uid ? base : EMPTY, cloud, tries);
    });
  }
  function push(base, cloud, tries) {
    var now = local(), next = merge(base, now, cloud.data);
    apply(now, next);
    var save = function (v) {
      write('syncBase', { v: v, uid: cloud.uid, email: cloud.email, pl: next.pl, bpm: next.bpm });
      return true;
    };
    if (samePl(next.pl, cloud.data.pl) && sameBpm(next.bpm, cloud.data.bpm)) return save(cloud.v);
    return call('sync', { v: cloud.v, data: next }).then(function (r) {
      if (r.status === 200) return r.json().then(function (x) { return save(x.v); });
      if (tries > 4) throw new Error('busy');
      // מכשיר אחר שמר בדיוק עכשיו: מאחדים עם מה ששמר ומנסים שוב.
      // מה שכבר הוחל כאן נכלל ב-next, ולכן נקודת ההשוואה היא מה שהשרת הציג לנו קודם.
      return answer(r, { v: cloud.v, uid: cloud.uid, pl: cloud.data.pl, bpm: cloud.data.bpm }, tries + 1);
    });
  }

  // כל שמירה של האתר במכשיר עוברת כאן, וכך יודעים מיד שיש מה לשלוח
  var realSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    var out = realSet.apply(this, arguments);
    if (!writing && this === localStorage && (key === 'playlists' || String(key).indexOf('bpm:') === 0)) {
      clearTimeout(timer);
      timer = setTimeout(sync, 1500);
    }
    return out;
  };
  // שינוי בלשונית אחרת באותו דפדפן
  window.addEventListener('storage', function (e) {
    if (e.key === 'playlists' && window.__setPlaylists) window.__setPlaylists(local().pl);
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
  var make = window.ytParts.make, page, body, pairing = 0;
  var CSS =
    '.sy{display:flex;flex-direction:column;align-items:center;gap:14px;max-width:560px;margin:auto;padding-top:4vh;text-align:center;font-size:18px;line-height:1.5}' +
    '.sy h2{margin:0;font-size:26px}.sy p{margin:0}.sy small,.sy .sy-dim{color:var(--muted);font-size:15px}.sy a{color:inherit}' +
    '.bt .sy button,.sy .sy-google{box-sizing:border-box;width:min(340px,100%);padding:12px 22px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font:600 17px system-ui,sans-serif}' +
    '.bt .sy .sy-main{background:var(--pill-main);color:#141414;border-color:transparent}' +
    '.sy .sy-google{display:flex;align-items:center;justify-content:center;gap:10px;background:#fff;color:#1f1f1f;text-decoration:none}' +
    '.sy-code{direction:ltr;padding:6px 18px;border-radius:12px;background:var(--surface);font:700 32px ui-monospace,monospace;letter-spacing:5px}' +
    '.sy-pair{flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:center;gap:20px 44px;text-align:start}' +
    '.sy-pair>div:last-child{display:flex;flex-direction:column;align-items:flex-start;gap:10px;max-width:440px}' +
    '.sy-pair ol{margin:0;padding-inline-start:22px;font-size:18px;line-height:1.8}' +
    '.sy-qr{flex:none;box-sizing:border-box;width:230px;padding:14px;border-radius:16px;background:#fff;line-height:0}.sy-qr svg{width:100%;height:auto}' +
    '.sy-bar{display:flex;align-items:center;gap:8px;margin:10px 0 14px;padding:9px 14px;border-radius:12px;background:var(--surface);font-size:15px}' +
    '.sy-bar b{color:#3ddc84;white-space:nowrap}.sy-bar.bad b{color:#ffb340}' +
    '@media(max-width:699px){.sy-pair{flex-direction:column}}@media print{.sy-bar{display:none}}';
  var G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-5 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';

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
  }
  function open() {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      body = make('div', 'sy');
      page.append(window.ytParts.head('', 'סגור סנכרון', close), body);
      document.body.appendChild(page);
    }
    page.hidden = false;
    window.ytParts.setBehind(true);
    home();
  }
  function close() {
    pairing++;
    page.hidden = true;
    window.ytParts.setBehind(false);
    var menu = document.querySelector('.menu-btn');
    if (menu) menu.focus({ preventScroll: true });
  }
  function home() {
    pairing++;
    if (signedIn()) return mine();
    if (app) return pair(); // באפליקציה Google לא מרשה להתחבר ישירות, לכן מתחברים בדפדפן ומאשרים בקוד
    var go = make('a', 'sy-google');
    go.href = '/api/auth/start';
    go.innerHTML = G;
    go.appendChild(make('span', '', 'התחברות עם Google'));
    var more = make('small', '', 'נשמרים רק כתובת המייל, הפלייליסטים וקצב השירים. אפשר למחוק הכול בכל רגע. ');
    var link = make('a', '', 'מידע על פרטיות');
    link.href = '/privacy';
    more.appendChild(link);
    fill(make('h2', '', 'אותם פלייליסטים בכל מכשיר'),
      make('p', '', 'מתחברים פעם אחת בכל מכשיר, והפלייליסטים מופיעים בטלוויזיה, במחשב ובטלפון.'),
      go, button('המשך בלי להתחבר', close), more);
  }

  function pair() {
    var mineNow = ++pairing;
    fill(make('p', '', 'מכין קוד…'));
    call('auth/pair', { device: model.split('|')[0] }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (p) {
      if (mineNow !== pairing) return;
      var box = make('div'), code = make('div', 'sy-code', p.code.slice(0, 3) + '-' + p.code.slice(3));
      if (tv) {
        var qr = make('div', 'sy-qr'), steps = make('ol');
        qr.innerHTML = p.qr; // ציור הריבוע, מהשרת שלנו
        ['סרוק את הריבוע במצלמת הטלפון', 'בחר בטלפון את חשבון Google שלך', 'ודא שזה הקוד שמופיע גם בטלפון, ואשר:'].forEach(function (t) {
          steps.appendChild(make('li', '', t));
        });
        box.append(make('h2', '', 'סנכרון עם חשבון Google'), steps, code,
          make('small', '', 'אין צורך להקליד סיסמה בשלט. המסך יתעדכן לבד.'), button('ביטול', close));
        fill(qr, box);
        body.className = 'sy sy-pair';
        body.style.maxWidth = '820px';
      } else {
        var copy = button('העתק קישור', function () {
          navigator.clipboard.writeText(p.link).then(function () { copy.textContent = '✓ הועתק. עכשיו פתח דפדפן והדבק'; },
            function () { copy.textContent = 'לא הצלחתי להעתיק. הקלד את הכתובת שלמעלה'; });
        }, 'sy-main'), addr = make('p', '', p.link.replace(/^https:\/\//, '').split('?')[0]);
        addr.dir = 'ltr';
        // גרסה חדשה של האפליקציה יודעת לפתוח את הדפדפן בעצמה, ואז אין צורך להעתיק
        if (app.openBrowser) fill(make('h2', '', 'סנכרון עם חשבון Google'),
          make('p', '', 'ההתחברות נעשית בדפדפן של הטלפון. התחבר שם ואשר, ואז חזור לכאן.'),
          button('התחברות בדפדפן', function () { app.openBrowser(p.link); }, 'sy-main'),
          make('small', '', 'ודא שזה הקוד שמופיע גם בדפדפן:'), code);
        else fill(make('h2', '', 'סנכרון עם חשבון Google'),
          make('p', '', 'ההתחברות נעשית בדפדפן הרגיל של הטלפון. העתק את הקישור, פתח את Chrome והדבק אותו בשורת הכתובת.'),
          copy, make('small', '', 'או הקלד בדפדפן את הכתובת הזו, ואז את הקוד:'), addr, code,
          make('small', '', 'אחרי האישור חזור לכאן. המסך יתעדכן לבד.'));
      }
      var end = Date.now() + p.seconds * 1000;
      (function ask() {
        if (mineNow !== pairing) return;
        if (Date.now() > end) return expired();
        call('auth/pair', { code: p.code, key: p.key }).then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; }).then(function (a) {
          if (mineNow !== pairing) return;
          if (a.state === 'gone') return expired();
          if (a.state !== 'ok') return setTimeout(ask, 3000);
          mine();
          syncAndClose();
        });
      })();
    }).catch(function () {
      if (mineNow === pairing) fill(make('p', '', 'לא הצלחתי להכין קוד. בדוק את החיבור לאינטרנט.'), button('נסה שוב', pair, 'sy-main'));
    });
  }
  function expired() { fill(make('p', '', 'תוקף הקוד הסתיים.'), button('קוד חדש', pair, 'sy-main')); }

  function mine() {
    pairing++;
    var a = account();
    var line = make('p', 'sy-state');
    fill(make('h2', '', 'הסנכרון פועל'), make('p', 'sy-dim', a ? a.email : ''), line,
      button('סנכרן עכשיו', syncAndClose, 'sy-main'),
      button('ניתוק המכשיר הזה', askOut), button('מחיקת המידע שלי מהחשבון', askDelete));
    paint();
  }
  // אחרי סנכרון מוצלח מציגים רגע את התוצאה וסוגרים לבד. אם נכשל, או שהמשתמש עבר בינתיים למסך אחר - לא סוגרים.
  function syncAndClose() {
    var here = pairing, line = body.querySelector('.sy-state');
    state = '';
    paint();
    sync().then(function (ok) {
      if (ok) setTimeout(function () { if (here === pairing && !page.hidden && line.isConnected) close(); }, 2500);
    });
  }
  function askOut() {
    fill(make('h2', '', 'לנתק את המכשיר הזה?'),
      make('p', '', 'הפלייליסטים יוסרו מהמכשיר הזה, אבל יישארו שמורים בחשבון ובשאר המכשירים. הם יחזרו לכאן כשתתחבר שוב.'),
      button('חזרה', mine, 'sy-main'), button('כן, נתק', function () {
        fill(make('p', '', 'שומר ומנתק…'));
        // קודם שומרים הכול בחשבון. בלי שמירה מוצלחת לא מסירים כלום.
        sync().then(function (ok) {
          if (!ok) throw new Error('not saved');
          return call('auth/logout', {});
        }).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          localStorage.removeItem('syncBase');
          write('playlists', []);
          if (window.__setPlaylists) window.__setPlaylists([]);
          fill(make('p', '', 'המכשיר נותק.'), button('סגור', close, 'sy-main'));
        }).catch(function () { failed(askOut); });
      }));
  }
  function askDelete() {
    fill(make('h2', '', 'למחוק את המידע מהחשבון?'),
      make('p', '', 'העותק שנשמר אצלנו יימחק לתמיד, וכל המכשירים ינותקו. הפלייליסטים שכבר נמצאים בכל מכשיר יישארו בו.'),
      button('חזרה', mine, 'sy-main'), button('כן, מחק', function () {
        fill(make('p', '', 'מוחק…'));
        call('auth/delete', {}).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          localStorage.removeItem('syncBase');
          fill(make('p', '', 'המידע נמחק והסנכרון כובה.'), button('סגור', close, 'sy-main'));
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
  }
  function addMenuItem() {
    var panel = document.querySelector('.menu-panel');
    if (!panel || panel.querySelector('.sy-open')) return;
    var after = Array.prototype.filter.call(panel.querySelectorAll('.menu-item'), function (b) { return /הפלייליסטים שלי/.test(b.textContent); })[0];
    if (!after) return;
    var b = make('button', 'menu-item sy-open'), label = make('span', 'menu-text', 'סנכרון בין מכשירים');
    label.appendChild(make('small', '', hint()));
    b.append(make('span', 'menu-icon', '🔄'), label);
    b.addEventListener('click', function () {
      panel.querySelector('.menu-head button').click();
      open();
    });
    after.after(b);
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(function () { addMenuItem(); bar(); }).observe(document.documentElement, { childList: true, subtree: true });
  addMenuItem();
  sync();
  window.__chordsSync = { sync: sync, merge: merge };
})();
