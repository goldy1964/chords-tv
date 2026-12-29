// פלייליסטים משותפים בין כל הנגנים: הסימן על כל פלייליסט, הבחירה מי רואה ומי עורך, והמסך "הפלייליסטים של כולם".
// פלייליסט של נגן אחר שהוספת אליך נשמר ברשימה הרגילה של האתר, ולכן מנגנים ועורכים אותו כמו כל פלייליסט.
// נשען על backing-track.js (מסך מלא) ועל sync.js (החשבון, השמירה במכשיר ואיחוד השינויים), שנטענים לפניו.
(function () {
  var S = window.__chordsSync, make = window.ytParts && window.ytParts.make;
  if (!S || !make) return;
  var MODES = {
    all: ['👥', 'משותף', 'נגן שרוצה יכול להצטרף. מי שהצטרף יכול לערוך, ושמו נרשם כאן.'],
    view: ['🔒', 'לא ניתן לעריכה', 'נגן שרוצה יכול להצטרף, ושמו נרשם כאן. רק אתה יכול לשנות.'],
    none: ['🙈', 'פרטי', 'רק אתה רואה אותו.'],
  };

  // "תומר ג., משה ל. ועוד 3"
  function names(list, max) {
    return list.slice(0, max).join(', ') + (list.length > max ? ' ועוד ' + (list.length - max) : '');
  }

  // ---------- מה שידוע במכשיר ----------
  function state() {
    var s = S.read('shared', {});
    if (!s.lists) s.lists = {};
    return s;
  }
  function lists() { var l = S.read('playlists', []); return Array.isArray(l) ? l : []; }
  function find(id) { return lists().filter(function (p) { return p.id === id; })[0]; }
  function setLists(next) {
    S.write('playlists', next);
    if (window.__setPlaylists) window.__setPlaylists(next);
  }

  // ---------- עדכון מול השרת ----------
  var running = null, again = false;
  function sync() {
    if (!S.signedIn()) return Promise.resolve(false);
    if (running) { again = true; return running; }
    running = round(0).catch(function () { return false; }).then(function (ok) {
      running = null;
      paint();
      if (again) { again = false; if (ok) return sync(); }
      return ok;
    });
    return running;
  }
  function round(tries) {
    var sig = state().sig;
    return S.call('shared?sync=1' + (sig ? '&sig=' + sig : '')).then(function (r) {
      if (r.status === 204) return null;
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (answer) {
      return send(settle(answer), tries);
    });
  }
  // משווה בין מה שבמכשיר, מה שבשרת, ומה שהיה בפעם הקודמת, ומעדכן את המכשיר.
  // מחזיר את מה שצריך לשלוח לשרת. הכול כאן קורה בבת אחת, בלי לחכות, ולכן עריכה של המשתמש לא הולכת לאיבוד.
  function settle(answer) {
    if (answer && state().uid && state().uid !== answer.uid) S.forgetShared(true); // המכשיר עבר לחשבון אחר
    var old = state(), now = { uid: old.uid, sig: old.sig, lists: {} }, cur = lists(), next = cur.slice(), out = [], mineChanged = false;
    var server = answer ? answer.lists : Object.keys(old.lists).map(function (id) { return old.lists[id]; });
    if (answer) { now.uid = answer.uid; now.sig = answer.sig; }
    var there = {};
    server.forEach(function (s) {
      there[s.id] = true;
      if (old.lists[s.id] && s.v < old.lists[s.id].v) s = old.lists[s.id]; // תשובה ישנה מהמאגר: לא חוזרים אחורה
      var was = old.lists[s.id], i = next.findIndex(function (p) { return p.id === s.id; }), here = next[i];
      if (!here && was) { // הוסר במכשיר הזה. נשאר רשום עד שהשרת מאשר.
        now.lists[s.id] = was;
        out.push({ act: s.mine ? 'drop' : 'leave', id: s.id });
      } else if (!here && s.mine) {
        now.sig = ''; // שלי, ועוד לא הגיע למכשיר הזה דרך סנכרון החשבון. בודקים שוב בפעם הבאה.
      } else if (!here) {
        next.push({ id: s.id, name: s.name, note: s.note, songs: s.songs, addedAt: Date.now() }); // הוספתי אותו במכשיר אחר
        now.lists[s.id] = s;
      } else {
        var one = s.mine || s.mode === 'all' ? S.joinOne(was, here, s) : s;
        if (!S.sameList(one, here)) {
          next[i] = { id: s.id, name: one.name, note: one.note, songs: one.songs, addedAt: here.addedAt };
          if (s.mine) mineChanged = true;
        }
        now.lists[s.id] = s;
        if (!S.sameList(one, s)) out.push({ act: 'save', id: s.id, v: s.v, name: one.name, note: one.note, songs: one.songs });
      }
    });
    // הבעלים הפסיק לשתף: יורד ממי שהוסיף אותו, ונשאר אצל הבעלים
    for (var id in old.lists) if (!there[id] && !old.lists[id].mine) next = next.filter(function (p) { return p.id !== id; });
    if (next.length !== cur.length || next.some(function (p, i) { return p !== cur[i]; })) setLists(next);
    S.write('shared', now);
    if (mineChanged) S.later(); // שינוי של נגן אחר בפלייליסט שלי נשמר גם בחשבון שלי
    return out;
  }
  function send(out, tries) {
    if (!out.length) return true;
    var job = out.shift();
    return S.call('shared', job).then(function (r) {
      if (r.status === 409) { // מישהו אחר שמר בדיוק עכשיו: מאחדים עם מה ששמר ומנסים שוב
        if (tries > 4) throw new Error('busy');
        return round(tries + 1);
      }
      if (r.status >= 500 || r.status === 429) throw new Error(r.status);
      return (r.ok ? r.json() : Promise.resolve(null)).then(function (x) {
        var s = state();
        if (job.act !== 'save') delete s.lists[job.id];
        else if (x) { s.lists[job.id].v = x.v; s.lists[job.id].name = job.name; s.lists[job.id].note = job.note; s.lists[job.id].songs = job.songs; }
        s.sig = '';
        S.write('shared', s);
        return send(out, tries);
      });
    });
  }

  // נקרא מ-sync.js בכל פעם שהאתר עצמו שומר את הפלייליסטים, כלומר: המשתמש שינה משהו
  function changed(before) {
    var known = state().lists, now = lists(), undo = false;
    var next = now.map(function (p) {
      var s = known[p.id];
      if (!s || s.mine || s.mode === 'all' || S.sameList(p, s)) return p;
      undo = true;
      return { id: p.id, name: s.name, note: s.note, songs: s.songs, addedAt: p.addedAt };
    });
    if (undo) {
      setTimeout(function () { setLists(next); toast('🔒 הפלייליסט הזה לא ניתן לעריכה. רק מי שיצר אותו יכול לשנות.'); }, 0);
      return;
    }
    var fresh = now.filter(function (p) { return !before.some(function (b) { return b.id === p.id; }); });
    if (fresh.length === 1 && S.signedIn()) setTimeout(function () { if (find(fresh[0].id)) choose(fresh[0].id, true); }, 300);
  }

  // ---------- המסכים ----------
  var CSS =
    '.sh-all,.sh-bar{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;margin:0 0 14px;padding:12px 14px;border:1px solid #ffb34059;border-radius:14px;background:#ffb3401f;color:inherit;font:600 16px system-ui,sans-serif;text-align:start}' +
    '.sh-bar{border-color:transparent;background:var(--surface);font-weight:400}button.sh-bar,.sh-all{cursor:pointer}' +
    '.sh-t{flex:1;min-width:0}.sh-t b,.sh-t small{display:block}.sh-t small{margin-top:2px;color:var(--muted);font-size:13px;font-weight:400}' +
    '.sh-go{flex:none;padding:6px 13px;border-radius:999px;background:var(--surface-2);font-size:14px;font-weight:600}' +
    '.sh-tag{flex:none;margin-inline:8px;padding:4px 10px;border-radius:999px;background:var(--surface-2);color:var(--muted);font-size:12.5px;white-space:nowrap}' +
    '.sh-lock .pl-tools,.sh-lock .pl-edit{display:none}.sh-lock .pl-title{pointer-events:none}' +
    '.sh-in{max-width:760px;margin:0 auto}.sh-in p{margin:0 0 14px;color:var(--muted);line-height:1.5}' +
    '.bt .sh-row{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;margin:0 0 9px;padding:13px 14px;border:2px solid transparent;border-radius:14px;background:var(--surface);text-align:start;font:400 17px system-ui,sans-serif}' +
    '.sh-row .sh-i{flex:none;font-size:26px}.sh-row b{overflow-wrap:anywhere}.bt .sh-row.on{border-color:#ffb340}' +
    '.bt .sh-main{width:100%;margin:0 0 16px;padding:13px;border:0;border-radius:999px;background:var(--pill-main);color:#141414;font-weight:700;font-size:17px}' +
    '.sh-in ol{margin:0;padding-inline-start:30px;line-height:1.9}.sh-in li small{color:var(--muted)}' +
    '.sh-toast{position:fixed;z-index:60;bottom:28px;left:50%;transform:translateX(-50%);width:max-content;max-width:88vw;box-sizing:border-box;padding:12px 20px;border-radius:16px;background:#2b2b30;color:#fff;font:600 16px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 6px 24px #0008}' +
    '@media print{.sh-bar,.sh-all,.sh-toast{display:none}}';
  var page, screen = 0, onClose, toastTimer;

  function toast(words) {
    var old = document.querySelector('.sh-toast'), t = make('div', 'sh-toast', words);
    if (old) old.remove();
    t.dir = 'rtl';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, 4500);
  }
  function show(title, closeTo) {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      document.body.appendChild(page);
    }
    page.hidden = false;
    page.textContent = '';
    page.scrollTop = 0;
    window.ytParts.setBehind(true);
    onClose = closeTo;
    var body = make('div', 'sh-in');
    page.append(window.ytParts.head(title, 'סגור', function () { onClose(); }), body);
    page.querySelector('h2').dir = 'auto';
    screen++;
    return body;
  }
  function hide() {
    screen++;
    page.hidden = true;
    window.ytParts.setBehind(false);
    focus(document.querySelector('.pl-view .sh-bar,.pl-view .sh-all') || document.querySelector('.menu-btn'));
  }
  // קוד השלט (tv.js) עלול להזיז את הסימון לראש המסך רגע אחרי שהמסך מתחלף. לכן מחזירים אותו, עד הלחיצה הבאה.
  var presses = 0, holding = 0;
  ['keydown', 'pointerdown'].forEach(function (n) { window.addEventListener(n, function () { presses++; }, true); });
  function focus(el) {
    if (!el) return;
    var before = presses, end = Date.now() + 900;
    clearInterval(holding);
    el.focus({ preventScroll: true });
    holding = setInterval(function () {
      if (presses !== before || Date.now() > end || !el.isConnected) return clearInterval(holding);
      if (document.activeElement !== el) el.focus({ preventScroll: true });
    }, 60);
  }
  function songsCount(n) { return n === 1 ? 'שיר אחד' : n + ' שירים'; }
  function row(icon, title, small, tag) {
    var b = make('button', 'sh-row'), t = make('span', 'sh-t'), name = make('b', '', title);
    name.dir = 'auto';
    name.style.textAlign = 'right';
    t.append(name, make('small', '', small));
    if (icon) b.append(make('span', 'sh-i', icon));
    b.append(t);
    if (tag) b.append(make('span', 'sh-tag', tag));
    return b;
  }

  // מי רואה ומי עורך. נפתח לבד אחרי יצירת פלייליסט, ובלחיצה על הסימן שלו. סגירה בלי לבחור לא משנה כלום.
  function choose(id, fresh) {
    var p = find(id), known = state().lists[id], mode = known ? known.mode : 'none';
    if (!p || (known && !known.mine)) return;
    var body = show('מי יראה את "' + p.name + '"?', hide), msg = make('p', '', fresh ? 'אתה מחליט. אפשר לשנות בכל רגע.' : 'עכשיו: ' + MODES[mode][0] + ' ' + MODES[mode][1] + '. כדי לשנות, בחר באחת האפשרויות שמתחתיו.');
    msg.setAttribute('role', 'status');
    body.append(msg);
    // המצב הנוכחי ראשון, והסימון של השלט מתחיל עליו: לחיצה בטעות לא תשתף כלום, והאפשרויות האחרות נמצאות מתחתיו
    [mode].concat(['all', 'view', 'none'].filter(function (m) { return m !== mode; })).forEach(function (m) {
      var text = MODES[m][2] + (m === 'none' && known ? ' הוא יירד מכל מי שהוסיף אותו.' : '');
      var b = row(MODES[m][0], MODES[m][1], text, m === mode && !fresh ? 'עכשיו' : '');
      b.classList.add('sh-choice');
      if (m === mode) b.classList.add('on');
      b.addEventListener('click', function () { 
        if (m !== mode) setMode(id, m, msg);
        else if (fresh) hide();
        else msg.textContent = 'זה המצב עכשיו. כדי לשנות, רד לאפשרות אחרת ולחץ עליה. כדי לצאת בלי לשנות, לחץ "חזור" או ✕.';
      });
      body.append(b);
    });
    focus(body.querySelector('.on'));
  }
  // בשלט, שמאלה וימינה עוברים בין האפשרויות כמו למטה ולמעלה: אין מה לבחור בצדדים, ובלי זה החץ נראה תקוע
  window.addEventListener('keydown', function (e) {
    var now = document.activeElement, step = { ArrowLeft: 'nextElementSibling', ArrowRight: 'previousElementSibling' }[e.key];
    if (!step || !now || !now.matches('.sh-choice')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (now[step] && now[step].matches('.sh-choice')) now[step].focus();
  }, true);
  function setMode(id, mode, msg) {
    var p = find(id), here = screen;
    if (!p) return hide();
    msg.textContent = 'שומר…';
    S.call('shared', mode === 'none' ? { act: 'drop', id: id } : { act: 'share', id: id, mode: mode, name: p.name, note: p.note, songs: p.songs }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (mode === 'none') {
        var s = state();
        delete s.lists[id];
        s.sig = '';
        S.write('shared', s);
      }
      // עדכון שכבר היה בדרך עלול להביא את המצב הקודם, לכן מחכים לו ואז מעדכנים שוב
      return Promise.resolve(running).then(sync);
    }).then(function () {
      if (here === screen) hide();
      paint();
      toast(MODES[mode][0] + ' ' + (mode === 'none' ? 'הפלייליסט פרטי. רק אתה רואה אותו.' : mode === 'all' ? 'הפלייליסט פתוח להצטרפות. מי שיצטרף יוכל לערוך.' : 'הפלייליסט פתוח להצטרפות, ורק אתה עורך.'));
    }).catch(function () {
      if (here === screen) msg.textContent = 'לא הצלחתי לשמור. שום דבר לא השתנה. בדוק את החיבור לאינטרנט ונסה שוב.';
    });
  }

  function everyone(focusId) {
    var body = show('הפלייליסטים של כולם', hide), here = screen, msg = make('p', '', 'טוען…');
    msg.setAttribute('role', 'status');
    body.append(msg);
    focus(page.querySelector('.bt-x'));
    S.call('shared').then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (x) {
      if (here !== screen) return;
      msg.textContent = x.lists.length ? 'פלייליסטים שהנגנים בחרו לשתף. בחר אחד כדי לראות את השירים.'
        : 'עוד אין פלייליסטים משותפים. כדי להיות הראשון, פתח פלייליסט שלך ולחץ על הסימן "🙈 פרטי".';
      var first;
      x.lists.forEach(function (p) {
        var b = row(MODES[p.mode][0], p.name, songsCount(p.count) + ' · ' + (p.mine ? 'שלך' : 'של ' + (p.by || 'אחד הנגנים')) +
          (p.mode === 'view' ? ' · לא ניתן לעריכה' : ''), p.joined ? '✓ הצטרפת' : '');
        b.addEventListener('click', function () { preview(p); });
        body.append(b);
        if (!first || p.id === focusId) first = b;
      });
      focus(first);
    }).catch(function () {
      if (here === screen) msg.textContent = 'לא הצלחתי לטעון. בדוק את החיבור לאינטרנט ונסה שוב.';
    });
  }
  function preview(p) {
    var body = show(p.name, function () { everyone(p.id); }), here = screen;
    var msg = make('p', '', 'טוען…');
    msg.setAttribute('role', 'status');
    body.append(msg);
    focus(page.querySelector('.bt-x'));
    S.call('shared?id=' + p.id).then(function (r) {
      if (r.status === 404) throw new Error('gone');
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (full) {
      if (here !== screen) return;
      var have = !!find(p.id);
      msg.textContent = full.mine ? 'הפלייליסט שלך. ' + MODES[full.mode][2]
        : 'של ' + (full.by || 'אחד הנגנים') + ' · ' + (full.mode === 'all' ? 'מי שמצטרף יכול לערוך.' : 'אפשר לנגן ממנו, ורק מי שיצר אותו יכול לשנות.') +
          (have ? '' : ' אם תצטרף, השם שלך יופיע לבעלים ולמשתתפים.');
      var go = make('button', 'sh-main', have ? '▶ פתח את הפלייליסט' : '➕ הצטרף לפלייליסט'), ol = make('ol');
      go.addEventListener('click', function () {
        if (have) return openList(p.id);
        msg.textContent = 'מצטרף…';
        S.call('shared', { act: 'join', id: p.id }).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return Promise.resolve(running).then(sync);
        }).then(function () {
          if (here !== screen) return;
          if (!find(p.id)) throw new Error('not here');
          openList(p.id);
        }).catch(function () { if (here === screen) msg.textContent = 'לא הצלחתי לצרף אותך. נסה שוב בעוד רגע.'; });
      });
      full.songs.forEach(function (s) {
        var li = make('li', '', s.title + ' ');
        li.append(make('small', '', s.artist));
        ol.append(li);
      });
      body.append(go, ol);
      focus(go);
    }).catch(function (e) {
      if (here === screen) msg.textContent = e.message === 'gone' ? 'הפלייליסט כבר לא משותף.' : 'לא הצלחתי לטעון. נסה שוב בעוד רגע.';
    });
  }
  function openList(id) {
    hide();
    if (window.__openPlaylist) window.__openPlaylist(id);
  }

  // ---------- בתוך מסך הפלייליסטים של האתר ----------
  function put(old, el, after) { // מחליף רק כשמשהו השתנה, כדי לא להזיז את הסימון של השלט סתם
    if (old && old.dataset.now === el.dataset.now) return;
    var had = old && old === document.activeElement;
    if (old) old.remove();
    after.after(el);
    if (had) focus(el);
  }
  function bar(icon, title, small, go, onClick) {
    var b = make(onClick ? 'button' : 'div', 'sh-bar'), t = make('span', 'sh-t');
    t.append(make('b', '', title), make('small', '', small));
    b.append(make('span', '', icon), t);
    if (go) b.append(make('span', 'sh-go', go));
    if (onClick) b.addEventListener('click', onClick);
    b.dataset.now = icon + title + small;
    return b;
  }
  function paint() {
    var view = document.querySelector('.pl-view');
    if (!view) return;
    var on = S.signedIn(), known = state().lists, id = view.dataset.id, form = view.querySelector(':scope>.pl-new');
    // האתר משתמש באותה מסגרת גם לרשימה וגם לפלייליסט פתוח, לכן מסירים את מה ששייך למסך הקודם
    var stale = view.querySelector(form ? '.sh-bar' : '.sh-all');
    if (stale) stale.remove();
    if (form) view.classList.remove('sh-lock');
    if (form && !view.querySelector('.sh-all')) {
      var all = make('button', 'sh-all'), t = make('span', 'sh-t');
      t.append(make('b', '', 'הפלייליסטים של כולם'), make('small', '', 'מה שהנגנים האחרים בחרו לשתף'));
      all.append(make('span', '', '👥'), t, make('span', '', '‹'));
      all.addEventListener('click', function () { if (S.signedIn()) everyone(); else S.open(); });
      form.before(all);
    }
    Array.prototype.forEach.call(view.querySelectorAll('.pl-card[data-id]'), function (c) {
      var s = known[c.dataset.id], m = MODES[s ? s.mode : 'none'], old = c.querySelector('.sh-tag');
      var words = !on ? '' : m[0] + ' ' + (s && !s.mine ? 'של ' + (s.by || 'נגן אחר') : s && s.with && s.with.length ? 'עם ' + names(s.with, 1) : m[1]);
      if ((old ? old.textContent : '') === words) return;
      if (old) old.remove();
      if (words) c.querySelector('.r-main').after(make('span', 'sh-tag', words));
    });
    var sub = view.querySelector('.pl-sub');
    if (!id || !sub) return;
    var s = known[id], own = !s || s.mine, m = MODES[s ? s.mode : 'none'], together = s && s.with || [];
    view.classList.toggle('sh-lock', !own && s.mode === 'view');
    var line = !on ? bar('🙈', 'שמור רק במכשיר הזה', 'כדי לשתף עם נגנים אחרים, צריך להתחבר', 'התחבר', function () { S.open(); })
      : own ? bar(m[0], !s ? m[1] : together.length ? 'משותף עם: ' + names(together, 8) : m[1] + ' · עוד לא הצטרף אף אחד', s && s.mode === 'view' && together.length ? 'לא ניתן לעריכה. ' + m[2] : m[2], 'שינוי', function () { choose(id); })
        : bar(m[0], 'של ' + (s.by || 'אחד הנגנים') + ' · משתתפים: ' + names(['אתה'].concat(together), 8), s.mode === 'all' ? 'אפשר לערוך. כל שינוי שלך מופיע אצל הבעלים ואצל כל המשתתפים.' : 'לא ניתן לעריכה. רק מי שיצר אותו יכול לשנות.');
    line.dataset.now += id; // הכפתור שייך לפלייליסט מסוים, גם אם הטקסט זהה
    put(view.querySelector('.sh-bar'), line, sub);
    var del = view.querySelector('.pl-delete');
    var words = own ? 'מחק פלייליסט' : 'הסר מהפלייליסטים שלי';
    if (del && del.textContent !== words) del.textContent = words;
  }
  // מחיקה של פלייליסט משותף: אומרים במדויק מה יקרה, ולמי
  window.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pl-delete'), id = b && b.closest('.pl-view').dataset.id, s = id && state().lists[id];
    if (!s) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var p = find(id);
    if (!p || !window.confirm(s.mine ? 'למחוק את הפלייליסט "' + p.name + '"? הוא יימחק גם אצל כל הנגנים שהוסיפו אותו.'
      : 'להסיר את "' + p.name + '" מהפלייליסטים שלך? אצל האחרים הוא יישאר.')) return;
    var next = lists().filter(function (x) { return x.id !== id; });
    localStorage.setItem('playlists', JSON.stringify(next)); // כמו מחיקה רגילה באתר, ולכן גם מסתנכרן כמוה
    if (window.__setPlaylists) window.__setPlaylists(next);
    if (window.__openPlaylist) window.__openPlaylist(null);
  }, true);

  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true });
  window.__chordsShared = { sync: sync, changed: changed, paint: paint, everyone: everyone, preview: preview, choose: choose, modes: MODES };
  paint();
  sync();
})();
