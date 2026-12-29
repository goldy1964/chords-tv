// קוד לסריקה (QR) לכל שיר ולכל פלייליסט, והתת-תפריט "הפלייליסטים שלי" בתפריט הצדדי.
// הקודים עצמם מצוירים בשרת (api/codes.js). נשען על backing-track.js, sync.js, shared.js ו-import-list.js, שנטענים לפניו.
//   #song=<מזהה> - סרקו קוד של שיר: בוחרים לאיזה פלייליסט להוסיף אותו
//   #list=<מזהה> - סרקו קוד של פלייליסט משותף: רואים אותו ומצטרפים
(function () {
  var parts = window.ytParts, S = window.__chordsSync;
  if (!parts || !S) return;
  var make = parts.make, page, body, run = 0, back = null, app = window.ChordsTvApp, tv = false;
  try { tv = / TV$/.test(app.model()); } catch (e) { app = null; }
  var ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2.500v2.500H14zM18 18h2v2h-2zM18.500 14H20M14 20h1.500"/></svg>';
  // התפריט הצדדי. לכל קטגוריה צבע משלה (--mn): ענבר לפלייליסטים, סגול לג'אם. הרקע של התפריט כהה גם בתצוגה הבהירה.
  var MENU_CSS =
    '.menu-panel .menu-text{font-weight:600}.menu-panel .menu-text small{font-weight:400}' +
    '.menu-panel .menu-icon{flex:none;display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:36px;height:36px;border-radius:11px;background:#ffffff14;font-size:18px}' +
    '.mn-lists,.mn-top-lists{--mn:255,179,64}.mn-jam,.mn-top-jam{--mn:176,140,255}' +
    '.menu-panel .mn-open{margin-top:4px;padding:10px;border:1px solid rgba(var(--mn),.38);border-radius:16px;background:linear-gradient(270deg,rgba(var(--mn),.26),rgba(var(--mn),.07))}' +
    '.menu-panel .mn-open:hover,.menu-panel .mn-open:active{background:linear-gradient(270deg,rgba(var(--mn),.36),rgba(var(--mn),.12))}' +
    '.mn-open .menu-text{font-size:19px;font-weight:800}.menu-panel .mn-open .menu-icon{width:40px;height:40px;background:rgba(var(--mn),.3);font-size:21px}' +
    '.mn-arrow{display:flex;align-items:center;justify-content:center;flex:none;margin-inline-start:auto;width:26px;height:26px;border-radius:50%;background:rgba(var(--mn),.22);color:rgb(var(--mn));transition:transform .18s}.mn-open[aria-expanded=true] .mn-arrow{transform:rotate(180deg)}' +
    '.mn-sub{display:flex;flex-direction:column;gap:2px;box-sizing:border-box;margin:2px 14px 6px 0;padding:5px;border:1px solid rgba(var(--mn),.28);border-radius:14px;background:rgba(var(--mn),.07);animation:mn-in .18s ease-out}' +
    '.menu-panel .mn-sub .menu-item{padding:7px 8px}.menu-panel .mn-sub .menu-icon{width:32px;height:32px;background:rgba(var(--mn),.17);font-size:16px}' +
    '@keyframes mn-in{from{opacity:0;transform:translateY(-8px)}}@media(prefers-reduced-motion:reduce){.mn-sub{animation:none}.mn-arrow{transition:none}}';
  var CSS =
    '.pl-songs>li>.qr-song{flex:none;align-self:center;display:flex;align-items:center;justify-content:center;width:32px;height:32px;margin-inline-end:2px;border:0;border-radius:8px;background:var(--surface-2);color:var(--text);cursor:pointer}' +
    '.pl-sub .qr-list{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border:0;border-radius:999px;background:var(--surface-2);color:var(--text);font:600 14px system-ui,sans-serif;cursor:pointer}' +
    '.qr{max-width:760px;margin:0 auto;font-size:18px;line-height:1.5}.qr h2{margin:0;text-align:right;font-size:27px;overflow-wrap:anywhere}.qr p{margin:0 0 12px}.qr .qr-dim{color:var(--muted);font-size:15px}' +
    '.qr-pair{display:flex;align-items:center;gap:30px;margin-top:8px}.qr-pair>div:last-child{flex:1;min-width:0}.qr-box{flex:none;box-sizing:border-box;width:280px;min-height:280px;padding:14px;border-radius:16px;background:#fff;line-height:0}.qr-box svg{width:100%;height:auto}' +
    '.qr-acts{display:flex;flex-direction:column;gap:10px;margin:14px 0}.bt .qr-acts button{padding:13px 18px;border:1px solid var(--pill-border);border-radius:14px;background:var(--surface);font-weight:600;font-size:17px;overflow-wrap:anywhere}' +
    '.bt .qr-acts .qr-main{background:var(--pill-main);color:#141414;border-color:transparent}' +
    '.qr form{display:flex;gap:8px;margin:0 0 14px}.qr input{flex:1;min-width:0;box-sizing:border-box;padding:12px 14px;border:1px solid var(--pill-border);border-radius:14px;background:var(--surface);color:var(--text);font:17px system-ui,sans-serif}.bt .qr form button{padding:0 18px;border:1px solid var(--pill-border);border-radius:14px;background:var(--surface-2);font-weight:600}' +
    '.menu-panel{overflow-y:auto}.menu-panel>*{flex-shrink:0}' +
    MENU_CSS + '.mn-sub[hidden],.menu-panel [data-mn-real]{display:none}' +
    (tv ? '.menu-panel .menu-item,.menu-panel .mn-sub .menu-item{padding-block:4px}.menu-panel .mn-open{padding-block:5px}.menu-panel .sy-card{margin-bottom:4px}' : '') +
    '@media(max-width:620px){.qr-pair{flex-direction:column;gap:16px;text-align:center}.qr-pair>div:last-child{width:100%}.qr h2{font-size:23px}.qr-pair h2{text-align:center}}@media print{.qr-song,.qr-list{display:none!important}}';

  function lists() {
    try { var l = JSON.parse(localStorage.getItem('playlists')); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function find(id) { return lists().filter(function (p) { return p.id === id; })[0]; }
  function shared(id) { return (S.read('shared', {}).lists || {})[id]; }
  function button(text, onClick, cls) {
    var b = make('button', cls || '', text);
    b.addEventListener('click', onClick);
    return b;
  }
  function show(title, from) {
    run++;
    back = from || null;
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      document.body.appendChild(page);
    }
    page.hidden = false;
    page.textContent = '';
    body = make('div', 'qr');
    page.append(parts.head(title, 'סגור', close), body);
    parts.setBehind(true);
    page.scrollTop = 0;
  }
  function close() {
    run++;
    page.hidden = true;
    parts.setBehind(false);
    if (/^#(song|list)=/.test(location.hash)) history.replaceState(null, '', location.pathname);
    var to = back && back() || document.querySelector('.menu-btn');
    if (to) to.focus({ preventScroll: true });
  }
  function ask(data) {
    return fetch('/api/codes', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Chords': '1' }, body: JSON.stringify(data),
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  // ---------- הצגת קוד ----------
  function code(name, small, steps, data) {
    var mine = run, pair = make('div', 'qr-pair'), box = make('div', 'qr-box'), side = make('div'), acts = make('div', 'qr-acts'), msg = make('p', 'qr-dim', 'מכין קוד…');
    msg.setAttribute('role', 'status');
    var h = make('h2', '', name);
    h.dir = 'auto';
    side.append(h, make('p', 'qr-dim', small), make('p', '', steps), msg, acts);
    pair.append(box, side);
    body.append(pair);
    page.querySelector('.bt-x').focus({ preventScroll: true });
    ask(data).then(function (c) {
      if (mine !== run) return;
      box.innerHTML = c.qr; // ציור הקוד, מהשרת שלנו
      msg.textContent = '';
      if (tv) return;
      var send = button('📤 שלח קישור', function () {
        if (navigator.share) return navigator.share({ title: name, text: name, url: c.link }).catch(function () { /* המשתמש ביטל */ });
        navigator.clipboard.writeText(c.link).then(function () { msg.textContent = '✓ הקישור הועתק. עכשיו הדבק אותו בהודעה לחבר.'; },
          function () { msg.textContent = 'העתק את הקישור: ' + c.link; });
      }, 'qr-main');
      acts.append(send);
    }).catch(function () { if (mine === run) msg.textContent = 'לא הצלחתי להכין קוד. בדוק את החיבור לאינטרנט, סגור ונסה שוב.'; });
  }
  function songCode(song, from) {
    show('קוד לשיר', from);
    code(song.title, song.artist, 'סרוק במצלמת הטלפון, ובחר שם לאיזה פלייליסט להוסיף את השיר.', { song: { url: song.url, title: song.title, artist: song.artist } });
  }
  // פלייליסט פרטי נשאר פרטי: יש לו קוד רק אחרי שהבעלים בחר לשתף אותו (👥 או 🔒)
  function listCode(id, from) {
    var p = find(id), s = shared(id);
    if (!p) return;
    show('קוד לפלייליסט', from);
    if (s && s.mode !== 'none') {
      return code(p.name, (p.songs.length === 1 ? 'שיר אחד' : p.songs.length + ' שירים') + ' · ' + (s.mode === 'all' ? '👥 מי שמצטרף יכול לערוך' : '🔒 לא ניתן לעריכה'),
        'סרוק במצלמת הטלפון, והתחבר עם Google. אז אפשר לראות את השירים ולהצטרף.', { shared: id });
    }
    var on = S.signedIn(), acts = make('div', 'qr-acts');
    var go = button(on ? 'בחר מי יראה את הפלייליסט' : 'התחבר', function () {
      close();
      if (on) window.__chordsShared.choose(id); else S.open();
    }, 'qr-main');
    acts.append(go);
    body.append(make('h2', '', '🙈 ' + p.name), make('p', '', 'הפלייליסט הזה פרטי, ולכן אין לו קוד. ' + (on ? 'כדי שאחרים יוכלו לסרוק אותו, בחר קודם 👥 או 🔒.' : 'כדי לשתף אותו, מתחברים קודם עם Google ובוחרים מי יראה אותו.')), acts);
    go.focus({ preventScroll: true });
  }

  // ---------- מי שסרק קוד ----------
  function login(text) { // בדפדפן: אחרי ההתחברות חוזרים לאותו קוד
    return button(text, function () {
      try { sessionStorage.setItem('afterLogin', location.hash); } catch (e) { /* יחזור למסך הראשי */ }
      location.href = '/api/auth/start';
    });
  }
  function gotSong(id) {
    show('הוספת שיר');
    var mine = run, msg = make('p', '', 'טוען…');
    msg.setAttribute('role', 'status');
    body.append(msg);
    ask({ show: id }).then(function (a) {
      if (mine === run) pick(a.song);
    }, function (e) {
      if (mine === run) msg.textContent = e.message === '404' ? 'תוקף הקוד הסתיים. בקש לפתוח אותו שוב.' : 'לא הצלחתי לטעון את השיר. בדוק את החיבור לאינטרנט ונסה שוב.';
    });
  }
  function pick(song) {
    var acts = make('div', 'qr-acts'), form = make('form'), input = make('input'), add = make('button', '', '+ צור והוסף');
    var h = make('h2', '', song.title);
    // פלייליסט של נגן אחר שלא ניתן לעריכה לא מוצע כאן
    var mine = lists().filter(function (p) { var s = shared(p.id); return !s || s.mine || s.mode === 'all'; });
    mine.forEach(function (p) {
      var has = p.songs.some(function (x) { return x.url === song.url; });
      acts.append(button((has ? '✓ ' : '+ ') + p.name, function () { save(p.id, p.name, song); }));
    });
    input.placeholder = 'שם לפלייליסט חדש';
    input.setAttribute('aria-label', 'שם לפלייליסט חדש');
    input.maxLength = 100;
    add.type = 'submit';
    form.append(input, add);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = input.value.trim(), id = '';
      if (!name) return input.focus();
      while (id.length < 8) id += Math.random().toString(36).slice(2, 10 - id.length);
      save(id, name, song);
    });
    body.textContent = '';
    body.append(h, make('p', 'qr-dim', song.artist), make('p', '', mine.length ? 'לאיזה פלייליסט להוסיף?' : 'אין עדיין פלייליסטים במכשיר הזה. תן שם לפלייליסט חדש:'), acts, form);
    if (!S.signedIn()) {
      var hint = make('div', 'qr-acts');
      hint.append(login('התחברות עם Google'));
      body.append(make('p', 'qr-dim', 'כדי לראות כאן את הפלייליסטים שלך מהאפליקציה, התחבר לאותו חשבון.'), hint);
    }
    body.append(open(song));
  }
  function open(song) {
    var acts = make('div', 'qr-acts');
    acts.append(button('🎸 פתח את האקורדים', function () { location.href = '/?song=' + encodeURIComponent(song.url); }));
    return acts;
  }
  function save(id, name, song) {
    var all = lists(), p = all.filter(function (x) { return x.id === id; })[0], had = false;
    var next = p ? all.map(function (x) {
      if (x.id !== id) return x;
      had = x.songs.some(function (y) { return y.url === song.url; });
      return had ? x : Object.assign({}, x, { songs: x.songs.concat(song) });
    }) : all.concat({ id: id, name: name, songs: [song], addedAt: Date.now() });
    if (!had) {
      localStorage.setItem('playlists', JSON.stringify(next)); // כמו שמירה רגילה של האתר, ולכן גם מסתנכרן כמוה
      if (window.__setPlaylists) window.__setPlaylists(next);
    }
    body.textContent = '';
    var done = make('h2', '', had ? 'השיר כבר נמצא שם' : '✓ השיר נוסף');
    done.setAttribute('role', 'status');
    body.append(done, make('p', '', song.title + ' · ' + name), open(song));
    var see = button('פתח את הפלייליסט', function () { close(); if (window.__openPlaylist) window.__openPlaylist(id); }, 'qr-main');
    body.lastChild.prepend(see);
    see.focus({ preventScroll: true });
  }
  function gotList(id) {
    if (S.signedIn() && window.__chordsShared) {
      history.replaceState(null, '', location.pathname);
      return window.__chordsShared.preview({ id: id, name: 'פלייליסט משותף' });
    }
    show('פלייליסט משותף');
    var acts = make('div', 'qr-acts'), go = login('התחברות עם Google');
    go.className = 'qr-main';
    acts.append(go);
    body.append(make('h2', '', 'שיתפו איתך פלייליסט'), make('p', '', 'כדי לראות את השירים ולהצטרף, התחבר עם Google. מיד אחר כך נחזור לכאן.'), acts);
    go.focus({ preventScroll: true });
  }

  // ---------- הכפתורים במסך של פלייליסט ----------
  function paint() {
    var view = document.querySelector('.pl-view[data-id]'), sub = view && view.querySelector('.pl-sub');
    if (sub && !sub.querySelector('.qr-list')) {
      var all = make('button', 'qr-list');
      all.innerHTML = ICON;
      all.append('קוד');
      all.setAttribute('aria-label', 'קוד לסריקה של הפלייליסט');
      all.addEventListener('click', function () {
        listCode(view.dataset.id, function () { return document.querySelector('.qr-list'); });
      });
      sub.append(all);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.pl-view[data-id] .pl-songs>li'), function (li) {
      var main = li.querySelector('.pl-song');
      if (!main || li.querySelector('.qr-song')) return;
      var b = make('button', 'qr-song');
      b.innerHTML = ICON;
      b.setAttribute('aria-label', 'קוד לסריקה של השיר');
      b.addEventListener('click', function () {
        var at = Array.prototype.indexOf.call(li.parentNode.children, li), p = find(li.closest('.pl-view').dataset.id);
        if (p && p.songs[at]) songCode(p.songs[at], function () { return document.querySelector('.pl-songs>li:nth-child(' + (at + 1) + ') .qr-song'); });
      });
      main.after(b);
    });
    menu();
  }

  // ---------- "הפלייליסטים שלי" ו"ג'אם" בתפריט הצדדי: לחיצה פותחת וסוגרת מתחתיהן את כל מה שקשור לעניין ----------
  // הלב שבבר העליון נשאר קיצור דרך.
  function menu() {
    var panel = document.querySelector('.menu-panel');
    if (!panel || panel.querySelector('.mn-open')) return;
    var after = panel.querySelector('.menu-item'); // "חיפוש"
    if (!after) return;
    var I = window.__importList, rows = [
      ['🎵', 'כל הרשימות שלי', 'פתיחה, יצירה ועריכה', function () { document.querySelector('.my-songs').click(); }],
      ['👥', 'פלייליסטים משותפים', 'מה שהנגנים בחרו לשתף', function () { if (S.signedIn()) window.__chordsShared.everyone(); else S.open(); }],
    ];
    if (I && !tv) rows.push(['⬇', 'ייבוא רשימת שירים', 'מ-YouTube או מ-Spotify', I.open]);
    if (I) rows.push(['📱', tv ? 'ייבוא רשימה בסריקת קוד' : 'קבלת רשימה בסריקת קוד', tv ? 'מ-YouTube או מ-Spotify' : 'מטלפון אחר, ישר לכאן', I.receive]);
    after = group(panel, after, '📋', 'הפלייליסטים שלי', 'רשימות, שיתוף וייבוא', 'mn-lists');
    rows.forEach(function (r) { after.append(item(r[0], r[1], r[2], panel, r[3])); });
    group(panel, after, '📡', JAM, 'נגינה יחד, כולם גוללים איתך', 'mn-jam');
    // בכל פתיחה של התפריט מתחילים סגור, כדי שיישאר קצר. ג'אם פעיל נשאר פתוח: הקוד והיציאה ממנו תמיד לפנינו.
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.menu-btn')) return;
      jam(panel);
      Array.prototype.forEach.call(panel.querySelectorAll('.mn-sub'), function (x) { fold(x, x.dataset.live === '1'); });
    }, true);
    // מספר העוקבים של הג'אם מתעדכן באתר בלי להחליף שורות
    new MutationObserver(function () { jam(panel); }).observe(panel, { characterData: true, childList: true, subtree: true });
    jam(panel);
  }
  function item(icon, title, small, panel, go) {
    var b = make('button', 'menu-item mn-item'), label = make('span', 'menu-text', title);
    if (small) label.appendChild(make('small', '', small));
    b.append(make('span', 'menu-icon', icon), label);
    if (go) b.addEventListener('click', function () {
      panel.querySelector('.menu-head button').click();
      go();
    });
    return b;
  }
  // שורה שפותחת וסוגרת את תת-התפריט שמתחתיה. מחזיר את תת-התפריט.
  function group(panel, after, icon, title, small, cls) {
    var top = item(icon, title, small), sub = make('div', 'mn-sub ' + cls);
    top.className = 'menu-item mn-open mn-top-' + cls.slice(3);
    var arrow = make('span', 'mn-arrow');
    arrow.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    top.append(arrow);
    top.addEventListener('click', function () { fold(sub, sub.hidden); });
    after.after(top, sub);
    fold(sub, false);
    return sub;
  }
  function fold(sub, open) {
    sub.hidden = !open;
    sub.previousSibling.setAttribute('aria-expanded', open);
  }
  // שורות הג'אם שייכות לאתר, והוא מחליף אותן כשג'אם נפתח או נגמר. לכן לא מזיזים אותן: הן מוסתרות,
  // ובתת-התפריט יש לכל אחת שורה זהה שלוחצת עליה. כל שורה שהאתר יוסיף עם המילה "ג'אם" תיכנס לכאן לבד.
  var JAM = "ג'אם";
  function jam(panel) {
    var sub = panel.querySelector('.mn-jam');
    if (!sub) return;
    var real = Array.prototype.filter.call(panel.children, function (b) {
      return b.matches('.menu-item:not(.mn-open):not(.bt-open)') && b.textContent.indexOf(JAM) >= 0;
    });
    // מאפיין ולא מחלקה: tv.js מעתיק את המחלקות של השורה האחרונה לשורת "יציאה מהאפליקציה"
    real.forEach(function (b) { if (!b.hasAttribute('data-mn-real')) b.setAttribute('data-mn-real', ''); });
    var now = real.map(function (b) { return b.textContent; }).join('|');
    if (sub.dataset.now === now) return;
    var was = sub.contains(document.activeElement);
    sub.dataset.now = now;
    sub.textContent = '';
    real.forEach(function (b) {
      var text = b.querySelector('.menu-text'), small = text && text.querySelector('small');
      sub.append(item((b.querySelector('.menu-icon') || {}).textContent, text ? text.firstChild.textContent : b.textContent, small && small.textContent, null, null));
      sub.lastChild.addEventListener('click', function () { b.click(); }); // האתר סוגר את התפריט בעצמו
    });
    var live = real.some(function (b) { return /שלי|סיים|יציאה/.test(b.textContent); }), top = sub.previousSibling.querySelector('.menu-text');
    top.firstChild.textContent = live ? JAM + ' פעיל' : JAM;
    top.lastChild.textContent = live ? 'קוד ויציאה' : 'נגינה יחד, כולם גוללים איתך';
    if ((sub.dataset.live === '1') !== live) {
      sub.dataset.live = live ? '1' : '0';
      fold(sub, live);
    }
    if (was) (sub.hidden ? sub.previousSibling : sub.firstChild).focus({ preventScroll: true });
  }

  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true });
  paint();
  function arrive() {
    var m = /^#(song|list)=([\w-]{4,40})$/.exec(location.hash);
    if (m) (m[1] === 'song' ? gotSong : gotList)(m[2]);
  }
  var again = '';
  try { again = sessionStorage.getItem('afterLogin') || ''; sessionStorage.removeItem('afterLogin'); } catch (e) { /* אין זיכרון */ }
  if (!location.hash && again) { // חזרנו מההתחברות: קודם הברכה, ואחריה הקוד שנסרק
    setTimeout(function () {
      var t = setInterval(function () {
        if (document.querySelector('.bt:not([hidden])')) return;
        clearInterval(t);
        history.replaceState(null, '', again);
        arrive();
      }, 300);
    }, 1500);
  } else arrive();
  window.addEventListener('hashchange', arrive);
})();
