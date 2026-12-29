// הפלייליסט של הג'אם: מי שפתח ג'אם בוחר פלייליסט, וכל מי שהצטרף רואה אותו עד סוף הג'אם. לצפייה בלבד.
// שום דבר לא מוצג בלי שהמארח בחר בו. לא נדרש חשבון. השרת: api/jam.js. מצב הג'אם מגיע מ-lib/jam-hook.js.
// נשען על backing-track.js (מסך מלא), שנטען לפניו.
(function () {
  var parts = window.ytParts;
  if (!parts) return;
  var make = parts.make, page, onScreen = '', presses = 0, holding = 0;
  // המארח: showing = {id, sent}. המשתתף: got = {v, list}.
  var jam = { role: '', code: '', url: '', on: false }, key = '', showing = null, got = null, asking = false, wantAgain = false;
  var CSS =
    '.share-bar button.jl-open{flex:none;padding:6px 12px;background:var(--accent);color:var(--on-accent);font-weight:700;font-size:13px}' +
    '.share-bar.leader button.jl-open.on{background:var(--share-btn);color:inherit}' +
    '.share-sheet .jl-open{display:block;box-sizing:border-box;width:calc(100% - 24px);max-width:420px;margin:0 auto 14px;padding:12px 16px;border:0;border-radius:12px;background:var(--accent);color:var(--on-accent);font:700 16px/1.35 system-ui,sans-serif;overflow-wrap:anywhere;cursor:pointer}' +
    '.share-sheet .jl-open.on{background:var(--surface-2);color:var(--text)}' +
    '.jl{max-width:760px;margin:0 auto;font-size:17px;line-height:1.5}.jl p{margin:0 0 14px;color:var(--muted)}' +
    '.bt .jl-row,.jl-song{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;margin:0 0 9px;padding:12px 14px;border:2px solid transparent;border-radius:14px;background:var(--surface);text-align:start}' +
    '.jl-t{flex:1;min-width:0;overflow-wrap:anywhere}.jl-t b,.jl-t small{display:block;text-align:right}.jl-t small{color:var(--muted);font-size:14px}.jl-t .jl-note{color:#ffb340}:root[data-theme=light] .jl-t .jl-note{color:#9a4a00}' +
    '.jl-row>span:first-child{flex:none;font-size:24px}.jl-tag{flex:none;padding:4px 11px;border-radius:999px;background:var(--surface-2);font-size:13px;white-space:nowrap}' +
    '.jl ol{list-style:none;margin:0;padding:0}.jl-num{flex:none;min-width:24px;color:var(--muted);text-align:center}' +
    '.bt .jl-row.on,.jl-song.on{border-color:#ffb340}.jl-song.on .jl-tag{background:#ffb340;color:#141414;font-weight:700}' +
    '.bt .jl-main{width:100%;margin:0 0 16px;padding:13px;border:0;border-radius:999px;background:var(--pill-main);color:#141414;font-weight:700}.bt .jl-main[disabled]{background:var(--surface-2);color:var(--text)}' +
    '@media print{.jl-open{display:none!important}}';

  function read(name, empty) { try { return JSON.parse(localStorage.getItem(name)) || empty; } catch (e) { return empty; } }
  function lists() { var l = read('playlists', []); return Array.isArray(l) ? l : []; }
  function find(id) { return lists().filter(function (p) { return p.id === id; })[0]; }
  function shared(id) { return (read('shared', {}).lists || {})[id]; }
  function count(n) { return n === 1 ? 'שיר אחד' : n + ' שירים'; }
  function call(data, last) {
    return fetch('/api/jam', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: !!last,
      headers: { 'Content-Type': 'application/json', 'X-Chords': '1' }, body: JSON.stringify(data),
    });
  }

  // ---------- מצב הג'אם ----------
  function changed() {
    var j = window.__jam, now = { role: j ? j.role : '', code: j ? j.code : '', url: j && j.remote ? j.remote.url : '', on: !!(j && (j.role === 'leader' || j.remote)) };
    var before = jam;
    if (now.role === before.role && now.code === before.code && now.url === before.url && now.on === before.on) return;
    jam = now;
    if (now.role !== before.role || now.code !== before.code) {
      if (before.role === 'leader') end(before.code);
      got = null;
      key = '';
      if (now.role === 'leader') key = Array.from(crypto.getRandomValues(new Uint8Array(24)), function (n) { return n.toString(16).padStart(2, '0'); }).join('');
      if (onScreen) hide();
    }
    if (now.role === 'follower') {
      if (!now.on) { // המארח סיים, או שהחיבור שלו נותק. אם יחזור, נבקש שוב.
        got = null;
        if (onScreen === 'list') gone();
      } else ask();
    }
    if (onScreen === 'list' && got) markNow();
    paint();
  }
  window.__jamChanged = changed;

  // ---------- המארח ----------
  // play = הגרסה שהמארח באמת פותח, כדי שאצל המשתתפים יסומן השיר הנכון
  function content(p) {
    var my = read('mySet', {}), s = shared(p.id);
    return {
      name: p.name, note: p.note, save: !s || !!s.mine, // פלייליסט של נגן אחר: רואים, אבל רק הבעלים מחליט על עותקים
      songs: p.songs.map(function (x) {
        var mine = s && my[p.id + '|' + x.url] || {};
        return { url: x.url, title: x.title, artist: x.artist, note: x.note, set: x.set, play: mine.v || (x.set || {}).v };
      }),
    };
  }
  function send(p) {
    var list = content(p), sent = JSON.stringify(list), code = jam.code;
    return call({ code: code, key: key, list: list }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (jam.role !== 'leader' || jam.code !== code) return call({ code: code, key: key, end: true }); // הג'אם נגמר בינתיים
      showing = { id: p.id, sent: sent, at: Date.now() };
    });
  }
  function end(code) {
    if (showing) call({ code: code, key: key, end: true }, true).catch(function () { /* יימחק לבד אחרי 10 דקות */ });
    showing = null;
  }
  // פעם בכמה שניות: אם המארח שינה את הפלייליסט, המשתתפים מקבלים את השינוי. ופעם בשתי דקות: "אני עדיין כאן".
  var busy = false;
  setInterval(function () {
    if (!showing || jam.role !== 'leader' || busy) return;
    var p = find(showing.id), mine = showing, job;
    if (!p || !p.songs.length) { end(jam.code); paint(); return; }
    if (JSON.stringify(content(p)) !== mine.sent) job = send(p);
    else if (Date.now() - mine.at > 120000) {
      job = call({ code: jam.code, key: key, alive: true }).then(function (r) {
        if (r.status === 404 && showing === mine) return send(p);
        if (r.ok) mine.at = Date.now();
      });
    }
    if (!job) return;
    busy = true;
    job.catch(function () { /* אין רשת: ננסה שוב בפעם הבאה */ }).then(function () { busy = false; });
  }, 5000);
  window.addEventListener('pagehide', function (e) { if (!e.persisted && jam.role === 'leader') end(jam.code); });

  function choose() {
    var body = show('איזה פלייליסט להציג בג\'אם?', 'choose'), msg = make('p', '', 'כל מי שהצטרף לג\'אם יראה את השירים וההערות, בלי אפשרות לשנות. כשהג\'אם נגמר, זה נעלם אצלם.');
    var playing = window.__playing && window.__playing.id, all = lists().filter(function (p) { return p.songs.length; }), first;
    msg.setAttribute('role', 'status');
    body.append(msg);
    if (showing) {
      first = row('⏹', 'הפסק להציג', 'המשתתפים לא יראו יותר את הפלייליסט. הג\'אם ממשיך.', '');
      first.addEventListener('click', function () { end(jam.code); hide(); paint(); toast('הפלייליסט כבר לא מוצג למשתתפים.'); });
      body.append(first);
    }
    // הפלייליסט שמנגנים ממנו עכשיו ראשון, ואחריו האחרון שנוסף
    all.reverse().sort(function (a, b) { return (b.id === playing) - (a.id === playing); });
    all.forEach(function (p) {
      var s = shared(p.id), on = showing && showing.id === p.id, icon = !s ? '🙈' : s.mode === 'all' ? '👥' : '🔒';
      var b = row(icon, p.name, count(p.songs.length) + (s ? '' : ' · פרטי. רק מי שבג\'אם יראה אותו, ועד סופו'), on ? '✓ מוצג עכשיו' : p.id === playing ? '▶ מנגנים ממנו' : '');
      if (on) b.classList.add('on');
      b.addEventListener('click', function () {
        if (on) return hide();
        var here = onScreen = 'choose' + Date.now();
        msg.textContent = 'שולח למשתתפים…';
        send(p).then(function () {
          if (onScreen === here) hide();
          paint();
          toast('📋 "' + p.name + '" מוצג עכשיו למשתתפי הג\'אם.');
        }).catch(function () { if (onScreen === here) msg.textContent = 'לא הצלחתי להציג את הפלייליסט. בדוק את החיבור לאינטרנט ונסה שוב.'; });
      });
      body.append(b);
      if (!first) first = b;
    });
    if (!all.length) msg.textContent = 'עוד אין לך פלייליסט עם שירים. אחרי שתיצור אחד, אפשר יהיה להציג אותו כאן.';
    focus(first || page.querySelector('.bt-x'));
  }

  // ---------- המשתתף ----------
  function ask() {
    if (jam.role !== 'follower' || !jam.on) return;
    if (asking) { wantAgain = true; return; }
    asking = true;
    var code = jam.code;
    call({ code: code, v: got ? got.v : '' }).then(function (r) {
      if (r.status === 200) return r.json();
      if (r.status === 404) return null;
      throw new Error(r.status); // 204 = אין חדש. כל תקלה אחרת: נשארים עם מה שיש
    }).then(function (x) {
      if (jam.role !== 'follower' || jam.code !== code || !jam.on) return;
      var had = got;
      got = x;
      if (onScreen === 'list') { if (x) draw(); else gone(); }
      if (x && !had) toast('📋 המארח מציג את הפלייליסט "' + x.list.name + '".');
      paint();
    }).catch(function () { /* ננסה שוב בפעם הבאה */ }).then(function () {
      asking = false;
      if (wantAgain) { wantAgain = false; ask(); }
    });
  }
  setInterval(function () { if (!document.hidden) ask(); }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });

  var body, savedAs = '', paused = false;
  function openList() {
    paused = !window.__tvUI && !!document.querySelector('.share-resume');
    body = show(got.list.name, 'list');
    draw();
    focus(page.querySelector('.jl-main') || page.querySelector('.jl-song'));
    var now = page.querySelector('.jl-song.on');
    if (now && page.scrollHeight > page.clientHeight && now.getBoundingClientRect().bottom > innerHeight) now.scrollIntoView({ block: 'center' });
    ask();
  }
  function draw() {
    var list = got.list, ol = make('ol'), at = document.activeElement && body.contains(document.activeElement) ? Array.prototype.indexOf.call(body.querySelectorAll('.jl-main,.jl-song'), document.activeElement) : -1;
    page.querySelector('h2').textContent = list.name;
    body.textContent = '';
    body.append(make('p', '', (list.note ? list.note + ' · ' : '') + count(list.songs.length) + ' · לצפייה בלבד, עד סוף הג\'אם'));
    if (list.save) {
      var b = make('button', 'jl-main', savedAs === jam.code + got.v ? '✓ נשמר אצלך' : '⬇ שמור אצלי');
      b.addEventListener('click', function () { save(b); });
      body.append(b);
    }
    list.songs.forEach(function (s, i) {
      var li = make('li', 'jl-song'), t = make('span', 'jl-t'), name = make('b', '', s.title);
      li.tabIndex = 0; // כדי שאפשר יהיה לגלול את הרשימה עם השלט
      name.dir = 'auto';
      t.append(name, make('small', '', s.artist));
      if (s.note) t.append(make('small', 'jl-note', '📝 ' + s.note));
      li.append(make('span', 'jl-num', String(i + 1)), t);
      ol.append(li);
    });
    body.append(ol);
    markNow();
    if (at >= 0) focus(body.querySelectorAll('.jl-main,.jl-song')[at] || page.querySelector('.bt-x'));
  }
  function markNow() {
    Array.prototype.forEach.call(body.querySelectorAll('.jl-song'), function (li, i) {
      var s = got.list.songs[i], on = !!jam.url && (s.play || s.url) === jam.url, tag = li.querySelector('.jl-tag');
      li.classList.toggle('on', on);
      if (on && !tag) li.append(make('span', 'jl-tag', '▶ עכשיו'));
      if (!on && tag) tag.remove();
    });
  }
  function gone() {
    body.textContent = '';
    body.append(make('p', '', jam.on ? 'המארח הפסיק להציג את הפלייליסט.' : 'הג\'אם נגמר, או שהמארח התנתק. אם הוא יחזור, הפלייליסט יופיע שוב.'));
    focus(page.querySelector('.bt-x'));
  }
  // עותק רגיל שלי. שינויים שלי בו לא מגיעים למארח.
  function save() {
    if (savedAs === jam.code + got.v) return;
    var id = '', list = got.list;
    while (id.length < 8) id += Math.random().toString(36).slice(2, 10 - id.length);
    var next = lists().concat({
      id: id, name: list.name, note: list.note, addedAt: Date.now(),
      songs: list.songs.map(function (s) { var c = Object.assign({}, s); delete c.play; return c; }),
    });
    savedAs = jam.code + got.v;
    hide();
    localStorage.setItem('playlists', JSON.stringify(next)); // כמו שמירה רגילה של האתר, ולכן גם מסתנכרן כמוה
    if (window.__setPlaylists) window.__setPlaylists(next);
    toast('✓ "' + list.name + '" נשמר בפלייליסטים שלך.');
  }

  // ---------- המסך ----------
  function show(title, name) {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      // גלילה בתוך המסך הזה לא אמורה לנתק את המשתתף מהגלילה של המארח
      ['wheel', 'touchmove', 'keydown'].forEach(function (n) { page.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
      document.body.appendChild(page);
    }
    onScreen = name;
    page.hidden = false;
    page.textContent = '';
    page.scrollTop = 0;
    var b = make('div', 'jl');
    page.append(parts.head(title, 'סגור', hide), b);
    page.querySelector('h2').dir = 'auto';
    parts.setBehind(true);
    return b;
  }
  function hide() {
    // חצי השלט מנתקים את המשתתף מהגלילה של המארח, גם כשהם נועדו רק להגיע לרשימה. לכן בסגירה חוזרים לסנכרון.
    var resume = document.querySelector('.share-resume');
    if (onScreen === 'list' && resume && !paused) resume.click();
    onScreen = '';
    page.hidden = true;
    parts.setBehind(false);
    paint();
    focus(document.querySelector('.share-sheet .jl-open') || document.querySelector('.share-bar .jl-open') || document.querySelector('.menu-btn'));
  }
  function row(icon, title, small, tag) {
    var b = make('button', 'jl-row'), t = make('span', 'jl-t'), name = make('b', '', title);
    name.dir = 'auto';
    t.append(name, make('small', '', small));
    b.append(make('span', '', icon), t);
    if (tag) b.append(make('span', 'jl-tag', tag));
    return b;
  }
  // קוד השלט (tv.js) עלול להזיז את הסימון רגע אחרי שהמסך מתחלף. מחזירים אותו, עד הלחיצה הבאה.
  ['keydown', 'pointerdown'].forEach(function (n) { window.addEventListener(n, function () { presses++; }, true); });
  function focus(el) {
    if (!el) return;
    var before = presses, until = Date.now() + 900;
    clearInterval(holding);
    el.focus({ preventScroll: true });
    holding = setInterval(function () {
      if (presses !== before || Date.now() > until || !el.isConnected) return clearInterval(holding);
      if (document.activeElement !== el) el.focus({ preventScroll: true });
    }, 60);
  }
  var timer;
  function toast(words) {
    var old = document.querySelector('.sh-toast'), t = make('div', 'sh-toast', words); // העיצוב ב-shared.js
    if (old) old.remove();
    t.dir = 'rtl';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    clearTimeout(timer);
    timer = setTimeout(function () { t.remove(); }, 4500);
  }

  // ---------- הכפתור: בפס של הג'אם, ואצל המארח גם בחלון של הקוד ----------
  function paint() {
    var lead = jam.role === 'leader', p = lead && showing && find(showing.id);
    put(document.querySelector('.share-bar'), '.share-bar-main', lead ? (p ? '📋 מוצג ✓' : '📋 הצג פלייליסט') : jam.role && got ? '📋 הפלייליסט' : '', !!p);
    put(document.querySelector('.share-sheet:has(.share-code)'), '.share-count', lead ? (p ? '📋 המשתתפים רואים: ' + p.name + ' · שינוי' : '📋 הצג למשתתפים גם את הפלייליסט') : '', !!p);
  }
  function put(box, after, words, on) {
    if (!box) return;
    var b = box.querySelector('.jl-open'), spot = box.querySelector(after);
    if (!words || !spot) { if (b) b.remove(); return; }
    if (!b) {
      b = make('button', 'jl-open');
      b.addEventListener('click', function () { if (jam.role === 'leader') choose(); else if (got) openList(); });
      spot.after(b);
    }
    if (b.textContent !== words) b.textContent = words;
    if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
  }

  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true });
  changed();
})();
