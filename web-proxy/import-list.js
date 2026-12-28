// "ייבוא רשימת שירים", במסך הפלייליסטים: מדביקים רשימה של שמות שירים (למשל מ-Spotify),
// האפליקציה מוצאת לכל שיר אקורדים ב-Tab4U וב-Ultimate Guitar, ויוצרת מהם פלייליסט חדש.
// המסך משתמש בעיצוב ובכלים של backing-track.js, שנטען לפני הקובץ הזה.
(function () {
  var MAX = 100;    // שירים בייבוא אחד
  var WORKERS = 3;  // כמה שירים מחפשים במקביל. לא יותר, כדי לא להעמיס על האתרים.
  var HE = /[\u0590-\u05ff]/;
  var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

  var EXTRA = /\bremaster(ed)?\b|^(live|mono|stereo|acoustic|single version|radio edit)\b/i; // תוספות של Spotify לשם השיר

  // ---------- קריאת הרשימה שהודבקה ----------
  function splitCsv(line, sep) {
    var out = [], cell = '', quoted = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === '"') { if (quoted && line[i + 1] === '"') { cell += c; i++; } else quoted = !quoted; }
      else if (c === sep && !quoted) { out.push(cell.trim()); cell = ''; }
      else cell += c;
    }
    out.push(cell.trim());
    return out;
  }
  // מחזיר [{a, b, sure}]. sure = ידוע ש-a הוא השיר ו-b האמן. בלי זה בודקים את שני הסדרים.
  function parse(text) {
    var lines = text.replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '').split(/\r?\n/).map(function (l) { return l.replace(/\u00a0/g, ' ').trim(); }).filter(Boolean);
    if (!lines.length) return [];
    var songs = [], sep = lines[0].indexOf('\t') >= 0 ? '\t' : ',';
    var heads = splitCsv(lines[0], sep).map(function (h) { return h.toLowerCase(); });
    var t = find(heads, /^(track|song|title)( name| title)?$|^(שם השיר|שיר)$/), r = find(heads, /^artists?( name)?(\(s\))?( name\(s\))?$|^(אמן|מבצע)$/);
    if (t >= 0 && r >= 0) { // קובץ מסודר עם כותרות, כמו ש-Exportify מפיק מ-Spotify
      lines.slice(1).forEach(function (l) {
        var c = splitCsv(l, sep);
        if (c[t]) songs.push({ a: c[t], b: (c[r] || '').split(/[,;]/)[0].trim(), sure: true });
      });
    } else {
      lines.forEach(function (l) {
        if (/^https?:|^spotify:/i.test(l)) return;
        l = l.replace(/^\s*(\d{1,3}\s*[.)\]:]|[-*•])\s+/, '');
        var c = l.indexOf('\t') >= 0 ? l.split('\t').map(function (x) { return x.trim(); }).filter(Boolean) : null;
        // "Hey Jude - Remastered 2015 - The Beatles": החלק של "Remastered" אינו שם ואינו אמן
        var parts = l.split(/\s+[-–—|]\s+/).filter(function (x, i) { return !i || !EXTRA.test(x); });
        var m = c ? [0, c[0], c[1] || ''] : parts.length > 1 ? [0, parts[0], parts.slice(1).join(' - ')] : null;
        if (!c && !m) l = parts[0];
        var by = !m && l.match(/^(.+)\s+by\s+(.+)$/i);
        if (m) songs.push({ a: m[1], b: m[2], sure: false });
        else if (by) songs.push({ a: by[1], b: by[2], sure: false });
        else songs.push({ a: l, b: '', sure: true });
      });
    }
    var seen = {};
    return songs.filter(function (s) {
      var k = norm(s.a) + '|' + norm(s.b);
      if (k === '|' || seen[k]) return false;
      return seen[k] = true;
    });
  }
  function find(list, re) {
    for (var i = 0; i < list.length; i++) if (re.test(list[i])) return i;
    return -1;
  }

  // ---------- השוואת שמות ----------
  // מורידים תוספות שיש ב-Spotify ואין באתרי האקורדים: "Remastered 2009", "Live", "(feat. ...)"
  function plain(s) {
    return String(s || '').replace(/\s*[([][^)\]]*[)\]]/g, ' ')
      .replace(/\s+[-–—]\s+[^-–—]*\b(remaster(ed)?|live|version|edit|mix|mono|stereo|acoustic|single|from)\b.*$/i, '')
      .replace(/\s+(feat|ft)\.?\s.*$/i, '').replace(/\s+/g, ' ').trim() || String(s || '').trim();
  }
  function norm(s) {
    return plain(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '')
      .replace(/&/g, ' and ').replace(/['’`"״׳]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^the /, '').trim();
  }
  function near(x, y) { // 0 שונה, 1 חלקי, 2 זהה
    x = norm(x); y = norm(y);
    if (!x || !y) return 0;
    if (x === y || x.replace(/ /g, '') === y.replace(/ /g, '')) return 2;
    var a = x.split(' '), b = y.split(' ');
    var common = a.filter(function (w) { return b.indexOf(w) >= 0; }).length;
    return common / Math.max(a.length, b.length) >= 0.6 || common === Math.min(a.length, b.length) && common > 1 ? 1 : 0;
  }
  // ציון להתאמה של תוצאה אחת: שם השיר חייב להתאים, האמן מחזק
  function scoreAs(song, artist, hit) {
    var t = near(song, hit.title), r = artist ? near(artist, hit.artist) : 0;
    if (!t) return 0;
    if (artist && !r && HE.test(artist) !== HE.test(hit.artist)) r = 0.5; // "Arik Einstein" מול "אריק איינשטיין": אי אפשר להשוות
    return t * 10 + r * 6;
  }
  function score(want, hit) {
    var s = scoreAs(want.a, want.b, hit);
    return want.sure || !want.b ? s : Math.max(s, scoreAs(want.b, want.a, hit));
  }
  // אותו שם שיר אצל אמן אחר הוא כנראה שיר אחר: מציעים אותו, אבל לא בוחרים בו לבד
  function fits(want, points) { return !want.b || points % 10 > 0; }
  function sure(want, points) { return want.b ? points >= 26 : points >= 20; } // שם זהה, ואמן מתאים אם צוין

  // ---------- חיפוש באתרים, דרך השרת המתווך שהאתר כבר משתמש בו ----------
  function load(url) {
    var full = '/api/proxy?url=' + encodeURIComponent(url) + '&ua=' + encodeURIComponent(UA);
    function once() {
      return fetch(full).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      });
    }
    return once().catch(function () {
      return new Promise(function (go) { setTimeout(go, 1500); }).then(once);
    }).then(function (h) { return new DOMParser().parseFromString(h, 'text/html'); });
  }
  function words(el, sel) { var x = el.querySelector(sel); return x ? x.textContent.replace(/\s*\/\s*$/, '').trim() : ''; }
  function tab4u(q) {
    return load('https://www.tab4u.com/resultsSimple?tab=songs&q=' + encodeURIComponent(q)).then(function (doc) {
      return Array.prototype.map.call(doc.querySelectorAll('a.ruSongLink[href*="tabs/songs/"]'), function (a) {
        return {
          url: new URL(a.getAttribute('href'), 'https://www.tab4u.com/').href, title: words(a, '.sNameI19'), artist: words(a, '.aNameI19'),
          site: 'Tab4U', votes: 0,
        };
      });
    });
  }
  function ug(q) {
    return load('https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q)).then(function (doc) {
      var store = doc.querySelector('.js-store');
      if (!store) throw new Error('no data');
      var list = JSON.parse(store.getAttribute('data-content')).store.page.data.results || [];
      return list.filter(function (x) { return x.type === 'Chords' && x.tab_url && !x.marketing_type; }).map(function (x) {
        return { url: x.tab_url, title: x.song_name, artist: x.artist_name, site: 'Ultimate Guitar', version: x.version, votes: (x.votes || 0) * (x.rating || 0) };
      });
    });
  }
  // מחפש באתר שמתאים לשפה, ורק אם אין שם התאמה בטוחה - גם בשני. מחזיר {hits, failed}.
  function look(want) {
    var a = plain(want.a), b = plain(want.b), full = (a + ' ' + b).trim(), hebrew = HE.test(full);
    var tries = hebrew ? [[tab4u, full], [ug, full]] : [[ug, full], [tab4u, full]];
    if (b) tries.push([hebrew ? tab4u : ug, a]); // בלי האמן: אולי הוא כתוב באתר אחרת
    var hits = [], failed = 0;
    function next(i) {
      if (i === tries.length || hits.length && sure(want, hits[0].points)) return Promise.resolve({ hits: hits, failed: failed > 0 });
      return tries[i][0](tries[i][1]).then(function (list) {
        list.forEach(function (h) {
          h.points = score(want, h);
          if (h.points && /^https:\/\//.test(h.url) && !hits.some(function (x) { return x.url === h.url; })) hits.push(h);
        });
        hits.sort(function (x, y) { return y.points - x.points || y.votes - x.votes; });
      }, function () { failed++; }).then(function () { return next(i + 1); });
    }
    return next(0);
  }

  // ---------- המסך ----------
  var make = window.ytParts.make, page, body, run = 0, rows = [], tv = false;
  try { tv = / TV$/.test(window.ChordsTvApp.model()); } catch (e) { /* דפדפן רגיל */ }
  var CSS =
    '.pl-view>.il-open{display:block;width:100%;margin:0 0 14px;padding:11px 14px;border:1px dashed var(--pill-border);border-radius:10px;background:none;color:var(--text);font:600 15px system-ui,sans-serif;cursor:pointer}' +
    '.il{max-width:760px;margin:0 auto;font-size:16px;line-height:1.5}.il p{margin:0 0 12px}.il .il-dim{color:var(--muted);font-size:14px}' +
    '.il textarea,.il input{box-sizing:border-box;width:100%;margin:0 0 12px;padding:11px 13px;border:1px solid var(--pill-border);border-radius:12px;background:var(--surface);color:var(--text);font:16px/1.5 system-ui,sans-serif}' +
    '.il textarea{height:34vh;min-height:130px;resize:vertical}' +
    '.il-acts{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}.il .il-acts button{padding:11px 20px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font-weight:600}' +
    '.il .il-acts .il-main{background:var(--pill-main);color:#141414;border-color:transparent}.il button:disabled{opacity:.45}' +
    '.il-warn{color:#ffb340}[data-theme=light] .il-warn{color:#a35200}' +
    '.il-rows{display:flex;flex-direction:column;gap:7px;margin:0 0 16px;padding:0;list-style:none}' +
    '.il-row{border-radius:12px;background:var(--surface);overflow:hidden}' +
    '.bt .il-top{display:flex;align-items:center;gap:11px;width:100%;padding:10px 13px;border:0;background:none;text-align:start}' +
    '.il-mark{flex:none;width:26px;text-align:center;font-weight:800}.il-ok .il-mark{color:#3ddc84}.il-check .il-mark{color:#ffb340}.il-none .il-mark{color:var(--error)}' +
    '.il-text{flex:1;min-width:0}.il-text b,.il-text small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.il-text b{text-align:right}.il-text small{color:var(--muted);font-size:13px}' +
    '.il-more{flex:none;color:var(--muted);font-size:13px}' +
    '.il-opts{display:flex;flex-direction:column;gap:6px;padding:4px 13px 12px}.bt .il-opts button{padding:9px 12px;border:1px solid var(--pill-border);border-radius:10px;background:var(--surface-2);text-align:start}' +
    '.bt .il-opts .il-on{border-color:#3ddc84}.il-again{display:flex;gap:8px}.il .il-again input{flex:1;min-width:0;width:auto;margin:0}';

  function button(text, onClick, cls) {
    var b = make('button', cls || '', text);
    b.addEventListener('click', onClick);
    return b;
  }
  function fill(list) {
    body.textContent = '';
    list.forEach(function (x) { if (x) body.appendChild(x); });
    page.scrollTop = 0;
  }
  function open() {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      body = make('div', 'il');
      page.append(window.ytParts.head('ייבוא רשימת שירים', 'סגור ייבוא', close), body);
      document.body.appendChild(page);
    }
    page.hidden = false;
    window.ytParts.setBehind(true);
    start('', '');
  }
  function close() {
    run++;
    page.hidden = true;
    window.ytParts.setBehind(false);
    var b = document.querySelector('.il-open');
    if (b) b.focus({ preventScroll: true });
  }

  function start(name, text) {
    run++;
    var title = make('input'), area = make('textarea'), note = make('p', 'il-warn');
    title.value = name;
    title.placeholder = 'שם לפלייליסט, למשל: הופעה ביום חמישי';
    title.setAttribute('aria-label', 'שם לפלייליסט');
    area.value = text;
    area.dir = 'auto';
    area.placeholder = 'אני ואתה - אריק איינשטיין\nWonderwall - Oasis';
    area.setAttribute('aria-label', 'רשימת השירים');
    note.setAttribute('role', 'status');
    note.hidden = true;
    var acts = make('div', 'il-acts'), go = button('מצא אקורדים', function () {
      var songs = parse(area.value);
      note.hidden = false;
      if (!songs.length) {
        note.textContent = /spotify/i.test(area.value)
          ? 'קישור של Spotify עוד לא נתמך. הדבק את שמות השירים, שיר בכל שורה.'
          : 'הדבק קודם את שמות השירים, שיר בכל שורה.';
        return;
      }
      search(title.value.trim() || 'רשימה מיובאת', songs, area.value);
    }, 'il-main');
    acts.append(go);
    fill([
      make('p', '', 'הדבק כאן רשימה, שיר בכל שורה: שם השיר, מקף, ושם האמן. האפליקציה תמצא להם אקורדים ותיצור פלייליסט חדש.'),
      tv ? make('p', 'il-warn', 'בטלוויזיה קשה להקליד רשימה. נוח יותר לייבא בטלפון או במחשב, ועם סנכרון הפלייליסט יופיע גם כאן.') : null,
      title, area, note, acts,
      make('p', 'il-dim', 'אפשר גם להדביק טבלה עם עמודות של שיר ואמן. עד ' + MAX + ' שירים בפעם אחת.'),
    ]);
    (tv ? go : title).focus({ preventScroll: true });
  }

  function search(name, songs, text) {
    var mine = ++run, cut = songs.length - MAX, done = 0, at = 0;
    songs = songs.slice(0, MAX);
    var status = make('p'), list = make('ol', 'il-rows'), acts = make('div', 'il-acts');
    status.setAttribute('role', 'status');
    var save = button('', function () { keep(name); }, 'il-main');
    acts.append(save, button('חזרה לרשימה', function () { start(name, text); }));
    rows = songs.map(function (want) {
      var row = { want: want, state: 'wait', hits: [], pick: null, el: make('li', 'il-row'), open: false };
      row.changed = count;
      list.appendChild(row.el);
      draw(row);
      return row;
    });
    fill([status, cut > 0 ? make('p', 'il-warn', 'הרשימה ארוכה: נלקחו ' + MAX + ' השירים הראשונים, ו-' + cut + ' לא נכללו.') : null, acts, list]);
    acts.lastChild.focus({ preventScroll: true });
    function count() {
      if (mine !== run) return;
      var ready = rows.filter(function (r) { return r.pick; }).length, busy = done < rows.length;
      var check = rows.filter(function (r) { return r.state === 'check'; }).length, none = rows.filter(function (r) { return r.state === 'none'; }).length;
      status.textContent = busy ? 'מוצא אקורדים… ' + done + ' מתוך ' + rows.length + '. אפשר להמשיך לגלול בינתיים.'
        : 'סיימתי. נמצאו אקורדים ל-' + ready + ' מתוך ' + rows.length + '.' + (check ? ' ' + check + ' מסומנים ב-? וכדאי לבדוק אותם.' : '') + (none ? ' השירים עם ✗ לא ייכנסו לפלייליסט.' : '');
      save.textContent = busy ? 'שמירה (עוד רגע…)' : 'צור פלייליסט עם ' + (ready === 1 ? 'שיר אחד' : ready + ' שירים');
      save.disabled = busy || !ready;
      if (!save.disabled && document.activeElement === acts.lastChild) save.focus({ preventScroll: true }); // בשלט: ישר אל השמירה
    }
    function worker() {
      var row = rows[at++];
      if (!row || mine !== run) return;
      resolve(row, function () { return mine === run; }).then(function () { done++; count(); worker(); });
    }
    count();
    for (var i = 0; i < WORKERS; i++) worker();
  }
  function resolve(row, alive) {
    return look(row.want).then(function (r) {
      if (!alive()) return;
      row.hits = r.hits.slice(0, 6);
      row.pick = row.hits[0] && fits(row.want, row.hits[0].points) ? row.hits[0] : null;
      row.state = !row.pick ? 'none' : sure(row.want, row.pick.points) ? 'ok' : 'check';
      row.failed = r.failed;
      draw(row);
    });
  }

  function draw(row) {
    var focus = row.el.contains(document.activeElement), w = row.want, p = row.pick;
    var asked = w.a + (w.b ? ' - ' + w.b : '');
    var top = button('', function () {
      if (row.state === 'wait') return;
      row.open = !row.open;
      draw(row);
    }, 'il-top');
    var text = make('span', 'il-text'), title = make('b', '', p ? p.title + (p.artist ? ' - ' + p.artist : '') : asked);
    title.dir = 'auto';
    text.append(title, make('small', '', row.state === 'wait' ? 'ממתין…'
      : row.state === 'none' ? (row.failed ? 'אחד האתרים לא ענה. לחץ כדי לנסות שוב' : row.hits.length ? 'נמצא רק אצל אמן אחר. לחץ כדי לבחור' : 'לא נמצאו אקורדים')
      : row.state === 'off' ? 'לא ייכנס לפלייליסט'
      : row.state === 'check' ? 'ביקשת: ' + asked : p.site));
    top.append(make('span', 'il-mark', { wait: '…', ok: '✓', check: '?', none: '✗', off: '–' }[row.state]), text);
    if (row.state !== 'wait') {
      top.append(make('span', 'il-more', row.open ? '▴' : 'החלף ▾'));
      top.setAttribute('aria-expanded', row.open);
    }
    row.el.className = 'il-row il-' + row.state;
    row.el.textContent = '';
    row.el.appendChild(top);
    if (row.open) row.el.appendChild(options(row, asked));
    if (focus) top.focus({ preventScroll: true });
  }
  function options(row, asked) {
    var box = make('div', 'il-opts');
    function set(state, pick) {
      row.state = state;
      row.pick = pick;
      row.open = false;
      draw(row);
      row.changed();
    }
    row.hits.forEach(function (h) {
      var b = button(h.title + ' - ' + h.artist + ' (' + h.site + (h.version ? ', גרסה ' + h.version : '') + ')', function () { set('ok', h); }, h === row.pick ? 'il-on' : '');
      b.dir = 'auto';
      box.appendChild(b);
    });
    if (row.pick) box.appendChild(button('לא להכניס את השיר הזה', function () { set('off', null); }));
    var form = make('form', 'il-again'), input = make('input'), go = make('button', '', 'נסה שוב');
    input.value = asked;
    input.dir = 'auto';
    input.setAttribute('aria-label', 'שם אחר לשיר');
    go.type = 'submit';
    form.append(input, go);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var want = parse(input.value)[0], mine = run;
      if (!want) return;
      row.want = want;
      row.state = 'wait';
      row.pick = null;
      row.open = false;
      draw(row);
      row.changed();
      resolve(row, function () { return mine === run; }).then(function () { row.changed(); });
    });
    box.appendChild(form);
    return box;
  }

  function keep(name) {
    var songs = [], seen = {};
    rows.forEach(function (r) {
      if (!r.pick || seen[r.pick.url]) return;
      seen[r.pick.url] = true;
      songs.push({ url: r.pick.url, title: r.pick.title, artist: r.pick.artist });
    });
    var lists = [];
    try { lists = JSON.parse(localStorage.getItem('playlists')) || []; } catch (e) { /* אין עדיין רשימות */ }
    var id = '';
    while (id.length < 8) id += Math.random().toString(36).slice(2, 10 - id.length);
    lists = lists.concat({ id: id, name: name, songs: songs, addedAt: Date.now() });
    try {
      localStorage.setItem('playlists', JSON.stringify(lists)); // מכאן גם הסנכרון יודע שיש פלייליסט חדש
    } catch (e) {
      body.firstChild.textContent = 'אין מספיק מקום במכשיר, והפלייליסט לא נשמר.';
      return;
    }
    if (window.__setPlaylists) window.__setPlaylists(lists); else location.reload();
    close();
  }

  // ---------- הכפתור במסך הפלייליסטים ----------
  function addButton() {
    var form = document.querySelector('.pl-view>.pl-new'), old = document.querySelector('.il-open');
    if (!form && old) old.remove(); // נפתח פלייליסט אחד: הכפתור שייך רק למסך הרשימות
    if (!form || old) return;
    form.after(button('⬇ ייבוא רשימת שירים', open, 'il-open'));
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(addButton).observe(document.documentElement, { childList: true, subtree: true });
  addButton();
  window.__importList = { parse: parse, look: look };
})();
