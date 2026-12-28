// הערות בפלייליסטים: הערה לכל שיר (למשל "תומר שר, משה בפזמון") והערה כללית לפלייליסט.
// ההערה נשמרת בתוך הפלייליסט עצמו, בשדה note, ומופיעה גם במסך השיר כשמנגנים מהפלייליסט.
// נשען על backing-track.js (מסך מלא), שנטען לפניו. פלייליסט שאסור לערוך מסומן ב-shared.js במחלקה sh-lock.
(function () {
  var make = window.ytParts && window.ytParts.make;
  if (!make) return;
  var MAX = 200;
  var CSS =
    '.nt-all{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;margin:0 0 14px;padding:12px 14px;border:0;border-radius:14px;' +
    'background:var(--surface);color:inherit;font:400 16px system-ui,sans-serif;text-align:start}button.nt-all{cursor:pointer}' +
    '.nt-all span:nth-child(2){flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}.nt-all.nt-none span:nth-child(2){color:var(--muted)}' +
    '.nt-go{flex:none;padding:6px 13px;border-radius:999px;background:var(--surface-2);font-size:14px;font-weight:600}' +
    '.nt-song{display:block;margin-top:4px;color:#ffb340;font-size:14.5px;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}' +
    ':root[data-theme=light] .nt-song{color:#9a4a00}' +
    '.song-titles .nt-song{font-size:16px}' +
    '.sh-lock .nt-edit{display:none}' +
    '.nt-in{max-width:760px;margin:0 auto}.nt-in p{margin:0 0 12px;color:var(--muted);line-height:1.5}' +
    '.nt-in input{box-sizing:border-box;width:100%;margin:0 0 14px;padding:13px 16px;border:1px solid var(--pill-border);border-radius:14px;' +
    'background:var(--surface);color:var(--text);font:400 18px system-ui,sans-serif}' +
    '.nt-row{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}' +
    '.bt .nt-row button{border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);padding:11px 20px;font-size:16px;max-width:100%;overflow-wrap:anywhere}' +
    '.bt .nt-row .nt-save{background:var(--pill-main);color:#141414;border-color:transparent;font-weight:700}' +
    '@media print{.nt-all,.nt-song{display:none}}';

  function lists() {
    try { var l = JSON.parse(localStorage.getItem('playlists')); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function find(id) { return lists().filter(function (p) { return p.id === id; })[0]; }
  // כמו שמירה רגילה של האתר, ולכן גם מסתנכרנת כמוה
  function save(id, url, note) {
    var next = lists().map(function (p) {
      if (p.id !== id) return p;
      if (url === null) return Object.assign({}, p, { note: note });
      return Object.assign({}, p, { songs: p.songs.map(function (s) { return s.url === url ? Object.assign({}, s, { note: note }) : s; }) });
    });
    localStorage.setItem('playlists', JSON.stringify(next));
    if (window.__setPlaylists) window.__setPlaylists(next);
  }

  // ---------- כתיבת הערה ----------
  var page;
  function close(back) {
    page.hidden = true;
    page.textContent = '';
    window.ytParts.setBehind(false);
    var focus = function () { var el = document.querySelector(back); if (el && page.hidden) el.focus({ preventScroll: true }); };
    focus();
    setTimeout(focus, 250); // קוד השלט עלול להזיז את הסימון רגע אחרי שהמסך נסגר
  }
  // url = null: ההערה הכללית של הפלייליסט
  function edit(id, url, at) {
    var p = find(id), song = p && url !== null && p.songs[at];
    if (!p || (url !== null && !song)) return;
    var back = url === null ? '.nt-all' : '.pl-songs>li:nth-child(' + (at + 1) + ') .nt-edit', now = (song || p).note || '';
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      document.body.appendChild(page);
    }
    page.hidden = false;
    page.textContent = '';
    window.ytParts.setBehind(true);
    var body = make('form', 'nt-in'), input = make('input'), row = make('div', 'nt-row'), ok = make('button', 'nt-save', 'שמור');
    var done = function (note) { save(id, url, note); close(back); };
    input.type = 'text';
    input.dir = 'auto';
    input.maxLength = MAX;
    input.value = now;
    input.placeholder = song ? 'למשל: תומר שר, משה בפזמון' : 'למשל: חזרה ביום שלישי בשמונה';
    input.setAttribute('aria-label', 'ההערה');
    ok.type = 'submit';
    row.append(ok);
    if (now) {
      var del = make('button', '', 'מחק את ההערה');
      del.addEventListener('click', function () { done(''); });
      row.append(del);
    }
    body.addEventListener('submit', function (e) { e.preventDefault(); done(input.value.replace(/\s+/g, ' ').trim()); });
    body.append(make('p', '', song ? 'מי שר, מי מנגן, או כל דבר שחשוב לזכור בשיר הזה.' : 'הערה לכל הפלייליסט.'), input, row);
    // הערות שכבר נכתבו בפלייליסט הזה, לבחירה בלחיצה אחת: בשלט זה הרבה יותר נוח מהקלדה
    var used = !song ? [] : p.songs.map(function (s) { return s.note; }).filter(function (n, i, all) { return n && n !== now && all.indexOf(n) === i; }).slice(0, 8);
    if (used.length) {
      var picks = make('div', 'nt-row');
      used.forEach(function (n) {
        var b = make('button', '', n);
        b.addEventListener('click', function () { done(n); });
        picks.append(b);
      });
      body.append(make('p', '', 'או בחר הערה שכבר כתבת בפלייליסט הזה:'), picks);
    }
    page.append(window.ytParts.head('📝 ' + (song ? song.title : p.name), 'סגור', function () { close(back); }), body);
    input.focus({ preventScroll: true });
  }

  // ---------- במסכים של האתר ----------
  function noteLine(box, note) { // מעדכן רק כשמשהו השתנה, כדי לא לצייר שוב ושוב
    var old = box.querySelector('.nt-song');
    if ((old ? old.textContent : '') === (note ? '📝 ' + note : '')) return;
    if (old) old.remove();
    if (!note) return;
    var el = make('span', 'nt-song', '📝 ' + note);
    el.dir = 'auto';
    el.style.textAlign = 'right';
    box.append(el);
  }
  function paintList(view) {
    var id = view.dataset.id, p = id && find(id), old = view.querySelector('.nt-all');
    if (!p) { if (old) old.remove(); return; }
    var locked = view.classList.contains('sh-lock'), now = [id, p.note || '', locked].join('|');
    if (!old || old.dataset.now !== now) {
      var had = old && old === document.activeElement;
      if (old) old.remove();
      if (p.note || !locked) {
        var all = make(locked ? 'div' : 'button', 'nt-all' + (p.note ? '' : ' nt-none'));
        all.append(make('span', '', '📝'), make('span', '', p.note || 'הערה לפלייליסט'));
        if (!locked) {
          all.append(make('span', 'nt-go', p.note ? 'שינוי' : 'כתוב'));
          all.addEventListener('click', function () { edit(id, null); });
        }
        all.dataset.now = now;
        var songs = view.querySelector('.pl-songs');
        if (songs) songs.before(all);
        if (had) all.focus({ preventScroll: true });
      }
    }
    Array.prototype.forEach.call(view.querySelectorAll('.pl-songs>li'), function (li, i) {
      var s = p.songs[i], tools = li.querySelector('.pl-tools'), main = li.querySelector('.r-main');
      if (!s || !main) return;
      noteLine(main, s.note);
      if (!tools || tools.querySelector('.nt-edit')) return;
      var b = make('button', 'nt-edit', '📝');
      b.setAttribute('aria-label', 'הערה לשיר');
      b.addEventListener('click', function () {
        var at = Array.prototype.indexOf.call(li.parentNode.children, li), q = find(id);
        if (q && q.songs[at]) edit(id, q.songs[at].url, at);
      });
      tools.prepend(b);
    });
  }
  // האתר לא אומר במסך השיר מאיזה פלייליסט מנגנים, לכן זוכרים מאיפה התחילו
  var playing = null;
  window.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pl-song,.pl-play'), view = b && b.closest('.pl-view');
    if (view) playing = view.dataset.id;
  }, true);
  function paintSong(titles) {
    var bar = document.querySelector('.pl-bar .pl-bar-mid'), at = bar && /(\d+)\/\d+\s*$/.exec(bar.textContent);
    var p = at && playing && find(playing), s = p && p.songs[at[1] - 1];
    noteLine(titles, s && s.note);
  }
  function paint() {
    var view = document.querySelector('.pl-view'), titles = document.querySelector('.song-page .song-titles');
    if (view) paintList(view);
    if (titles) paintSong(titles);
  }

  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(paint).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  paint();
})();
