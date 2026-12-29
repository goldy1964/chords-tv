// "ייבוא רשימת שירים", במסך הפלייליסטים: מדביקים רשימה של שמות שירים (למשל מ-Spotify),
// האפליקציה מוצאת לכל שיר אקורדים ב-Tab4U וב-Ultimate Guitar, ויוצרת מהם פלייליסט חדש.
// המסך משתמש בעיצוב ובכלים של backing-track.js, שנטען לפני הקובץ הזה.
(function () {
  var MAX = 100;    // שירים בייבוא אחד
  var WORKERS = 6;  // כמה שירים מחפשים במקביל. לא יותר, כדי לא להעמיס על האתרים.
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
      .replace(/&/g, ' and ').replace(/['’`"״׳]/g, '').replace(/וו/g, 'ו').replace(/יי/g, 'י').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^the /, '').trim();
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
  // אתר שענה "יותר מדי בקשות" (429): לא פונים אליו דקה, כדי לא להאריך את החסימה. בינתיים מחפשים באתר השני.
  var REST = 60000, resting = {};
  function load(url) {
    var host = new URL(url).host;
    if (resting[host] > Date.now()) return Promise.reject(new Error('resting'));
    var full = '/api/proxy?url=' + encodeURIComponent(url) + '&ua=' + encodeURIComponent(UA);
    function once() {
      return fetch(full).then(function (r) {
        if (r.status === 429) resting[host] = Date.now() + REST;
        if (!r.ok) throw new Error(r.status);
        return r.text();
      });
    }
    return once().catch(function (e) {
      if (e.message === '429') throw e;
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
  var SLOW = 3000; // אתר שלא ענה תוך 3 שניות: לא מחכים לו, ושואלים בינתיים גם את האחרים
  // מחפש באתר שמתאים לשפה, ורק אם אין שם התאמה בטוחה - בשאר, במקביל. מחזיר {hits, failed}.
  function look(want) {
    var a = plain(want.a), b = plain(want.b), full = (a + ' ' + b).trim(), hebrew = HE.test(full);
    var tries = hebrew ? [[tab4u, full], [ug, full]] : [[ug, full], [tab4u, full]];
    if (b) tries.push([hebrew ? tab4u : ug, a]); // בלי האמן: אולי הוא כתוב באתר אחרת
    var hits = [], failed = 0;
    function good() { return hits.length > 0 && sure(want, hits[0].points); }
    function ask(i) {
      return tries[i][0](tries[i][1]).then(function (list) {
        list.forEach(function (h) {
          h.points = score(want, h);
          if (h.points && /^https:\/\//.test(h.url) && !hits.some(function (x) { return x.url === h.url; })) hits.push(h);
        });
        hits.sort(function (x, y) { return y.points - x.points || y.votes - x.votes; });
      }).catch(function () { failed++; });
    }
    return new Promise(function (done) {
      var left = tries.length, more = false;
      function answered() { // מספיקה התאמה בטוחה אחת, גם אם אתר אחר עוד לא ענה
        left--;
        if (good() || !left) done({ hits: hits, failed: failed > 0 }); else rest();
      }
      function rest() {
        if (more || good()) return;
        more = true;
        for (var i = 1; i < tries.length; i++) ask(i).then(answered);
      }
      ask(0).then(answered);
      setTimeout(rest, SLOW);
    });
  }

  var loading;
  function reader() { // הקובץ נטען רק כשמוסיפים צילום
    if (loading) return loading;
    loading = new Promise(function (done, fail) {
      var s = document.createElement('script');
      s.src = '/screenshot.js';
      s.onload = done;
      s.onerror = function () { loading = null; fail(new Error('load')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // ---------- המסך ----------
  var spotify = window.spotifyList || { signedIn: function () { return false; } }; // אם הקובץ לא נטען, ההדבקה עדיין עובדת
  var make = window.ytParts.make, page, body, run = 0, rows = [], tv = false;
  try { tv = / TV$/.test(window.ChordsTvApp.model()); } catch (e) { /* דפדפן רגיל */ }
  var CSS =
    '.il-name{overflow-wrap:anywhere}.il-got{font-size:20px}.pl-sub .il-add{padding:7px 14px;border:0;border-radius:999px;background:var(--surface-2);color:var(--text);font:600 14px system-ui,sans-serif;cursor:pointer}.pl-view>.il-open{display:block;width:100%;margin:0 0 14px;padding:11px 14px;border:1px dashed var(--pill-border);border-radius:10px;background:none;color:var(--text);font:600 15px system-ui,sans-serif;cursor:pointer}' +
    '.il{max-width:760px;margin:0 auto;font-size:16px;line-height:1.5}.il p{margin:0 0 12px}.il .il-dim{color:var(--muted);font-size:14px}' +
    '.il textarea,.il input{box-sizing:border-box;width:100%;margin:0 0 12px;padding:11px 13px;border:1px solid var(--pill-border);border-radius:12px;background:var(--surface);color:var(--text);font:16px/1.5 system-ui,sans-serif}' +
    '.bt .il-shot{display:block;width:100%;margin:0 0 14px;padding:13px 18px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font-weight:700}.il-field{display:block;margin:0 0 4px;font-weight:600}.il-field textarea,.il-field input{margin-top:6px;font-weight:400}.bt .il-link{display:block;margin-top:10px;padding:9px 16px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font-weight:600}' +
    '.il textarea{height:34vh;min-height:130px;resize:vertical}.il textarea.il-paste{height:130px;border:2px dashed #ffb340;font-size:19px}' +
    '.bt .il-spot{display:block;width:100%;margin:0 0 14px;padding:13px 18px;border:0;border-radius:999px;background:#1ed760;color:#08150c;font-weight:700}.il-logo{display:block;width:102px;height:32px;margin:0 0 14px;background:currentColor;-webkit-mask:url(/spotify-logo.svg) center/contain no-repeat;mask:url(/spotify-logo.svg) center/contain no-repeat}.il-lists .il-text b{white-space:normal}.il-pair{display:flex;align-items:center;gap:22px;margin:0 0 14px}.il-qr{flex:none;box-sizing:border-box;width:216px;padding:12px;border-radius:14px;background:#fff;line-height:0}.il-code{display:block;margin:0 0 12px;font:700 38px ui-monospace,monospace;letter-spacing:6px;direction:ltr;text-align:right}@media(max-width:560px){.il-pair{flex-direction:column}.il-code{text-align:center}}.il a{display:block;margin:0 0 12px;color:inherit}.bt .il-out{padding:0;border:0;background:none;color:var(--muted);text-decoration:underline;font-size:14px}.il-acts{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}.il .il-acts button{padding:11px 20px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font-weight:600}' +
    '.il .il-acts .il-main{background:var(--pill-main);color:#141414;border-color:transparent}.il button:disabled{opacity:.45}' +
    '.bt .il-big button{padding:20px 18px;font-size:19px}.bt .il-big button:not(.il-main){padding:12px;font-size:16px}.il-h{margin:0 0 10px;font-size:22px}.il-next{display:flex;flex-direction:column;gap:10px;margin:0 0 16px}.bt .il-next button{padding:14px 18px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface);font-weight:700}.bt .il-next .il-main{background:var(--pill-main);color:#141414;border-color:transparent}.il-warn{color:#ffb340}[data-theme=light] .il-warn{color:#a35200}' +
    '@media(max-width:560px){.il-tv{flex-direction:column;gap:16px}}.il-wide button{flex:1}.il-tv{display:flex;align-items:center;gap:30px;margin:0 0 18px}.il-tv .il-qr{width:250px;min-height:250px}.il-tv svg{width:100%;height:auto}.il-tv .il-steps{font-size:21px}.il-wait{color:#ffb340;font-weight:600}[data-theme=light] .il-wait{color:#a35200}' +
    '.il-steps{margin:0 0 14px;padding:0 26px 0 0;font-size:18px}.il-steps li{margin:0 0 9px;padding-inline-start:4px}.il-steps li::marker{font-weight:800}' +
    '.il-rows{display:flex;flex-direction:column;gap:7px;margin:0 0 16px;padding:0;list-style:none}' +
    '.il-row{border-radius:12px;background:var(--surface);overflow:hidden}' +
    '.il-line{display:flex;align-items:center}.bt .il-del{flex:none;display:grid;place-items:center;width:44px;height:44px;margin-inline-end:6px;padding:0;border:0;border-radius:10px;background:none;color:#ff453a}[data-theme=light] .bt .il-del{color:#c81e14}.il-del svg{width:20px;height:20px}@media(hover:hover){.bt .il-del:hover{background:var(--surface-2)}}' +
    '.il-gone{background:none;border:1px dashed var(--pill-border)}.il-was{flex:1;min-width:0;padding:4px 13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:14px}.bt .il-back{flex:none;margin:4px 6px;padding:7px 14px;border:0;border-radius:999px;background:var(--surface-2);font-weight:600}' +
    '.bt .il-top{display:flex;align-items:center;gap:11px;flex:1;min-width:0;padding:10px 13px;border:0;background:none;text-align:start}' +
    '.il-mark{flex:none;width:26px;text-align:center;font-weight:800}.il-ok .il-mark{color:#3ddc84}.il-check .il-mark{color:#ffb340}.il-none .il-mark{color:var(--muted)}' +
    '.il-text{flex:1;min-width:0}.il-text b,.il-text small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.il-text b{text-align:right}.il-text small{color:var(--muted);font-size:13px}' +
    '.il-more{flex:none;color:var(--muted);font-size:13px}' +
    '.il-opts{display:flex;flex-direction:column;gap:6px;padding:4px 13px 12px}.bt .il-opts button{padding:9px 12px;border:1px solid var(--pill-border);border-radius:10px;background:var(--surface-2);text-align:start}' +
    '.bt .il-opts .il-on{border-color:#3ddc84}.il-again{display:flex;gap:8px}.il .il-again input{flex:1;min-width:0;width:auto;margin:0}';

  function button(text, onClick, cls) {
    var b = make('button', cls || '', text);
    b.addEventListener('click', onClick);
    return b;
  }
  // כללי העיצוב של Spotify: הלוגו המלא מופיע ליד כל שם שהגיע ממנה, והשם מוצג בשלמותו
  function logo() {
    var l = make('span', 'il-logo');
    l.setAttribute('role', 'img');
    l.setAttribute('aria-label', 'Spotify');
    return l;
  }
  function fill(list) {
    body.textContent = '';
    list.forEach(function (x) { if (x) body.appendChild(x); });
    page.scrollTop = 0;
  }
  function open() {
    show();
    if (tv) onTv(); else start('', '');
  }

  // ---------- הוספת רשימה לטלוויזיה, בסריקת קוד ----------
  // בשלט קשה להדביק ולהקליד, ולכן הטלוויזיה מציגה קוד QR. הטלפון שסורק אותו פותח את מסך הייבוא,
  // והפלייליסט המוכן עובר לטלוויזיה דרך api/codes.js. אף אחד מהם לא צריך להיות מחובר לחשבון.
  var toScreen = 'לטלוויזיה', toName = null; // בטלפון: שם הפלייליסט בטלוויזיה שמוסיפים אליו, או '' לרשימה חדשה
  var toTv = (/^#tv=([\w-]{43})$/.exec(location.hash) || [])[1] || ''; // בטלפון: הטלוויזיה שאליה שולחים
  function ask(data) {
    return fetch('/api/codes', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Chords': '1' }, body: JSON.stringify(data),
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  // into: הפלייליסט שמוסיפים אליו. בלעדיו נוצרת רשימה חדשה.
  var SAVED = 'רשימות שכבר שמרת מופיעות לבד בלב ❤, בכל מכשיר שמחובר לאותו חשבון Google.';
  function onTv(into) {
    var mine = ++run, box = make('div', 'il-tv'), qr = make('div', 'il-qr'), side = make('div'), steps = make('ol', 'il-steps');
    current = null;
    ['בטלפון: העתק קישור לפלייליסט מ-YouTube, או צלם את הרשימה ב-Spotify.', 'סרוק את הקוד במצלמת הטלפון.', 'לחץ שם "הדבק" או "בחר צילום". ' + (into ? 'השירים יתווספו לפלייליסט הזה.' : 'הרשימה תופיע כאן.')].forEach(function (t) { steps.append(make('li', '', t)); });
    var wait = make('p', 'il-wait', 'מכין קוד…'), acts = make('div', 'il-next');
    wait.setAttribute('role', 'status');
    var typing = into ? button('סגור', function () { close(); }) : button(tv ? '⌨️ הקלדת שמות שירים עם השלט' : 'ייבוא במכשיר הזה', function () { start('', ''); });
    acts.append(typing);
    var h = make('h2', 'il-h il-name', into ? '📃 ' + into.name : '➕ רשימה חדשה');
    side.append(steps, make('p', 'il-dim', 'לא צריך להתחבר לשום חשבון.'), wait);
    box.append(qr, side);
    fill([h, box, acts, into ? null : make('p', 'il-dim', '💡 הקוד מביא לכאן רשימה חדשה מהטלפון. ' + SAVED)]);
    typing.focus({ preventScroll: true });
    function again(text) {
      qr.textContent = '';
      wait.textContent = text;
      var b = button('קוד חדש', function () { onTv(into); }, 'il-main');
      acts.prepend(b);
      b.focus({ preventScroll: true });
    }
    ask({ title: into ? into.name : '', tv: tv }).then(function (p) {
      if (mine !== run) return;
      qr.innerHTML = p.qr; // ציור הקוד, מהשרת שלנו
      wait.textContent = '⏳ מחכה לשירים מהטלפון…';
      var end = Date.now() + p.seconds * 1000;
      (function check() {
        if (mine !== run) return;
        if (Date.now() > end) return again('תוקף הקוד הסתיים.');
        ask({ id: p.id, key: p.key }).catch(function () { return { lists: [] }; }).then(function (a) {
          if (mine !== run) return;
          if (!a.lists.length) return setTimeout(check, 3000);
          if (into) return added(into.id, a.lists);
          a.lists.slice(0, -1).forEach(store);
          var last = a.lists[a.lists.length - 1];
          arrived(last.name, songCount(last.songs.length), function () { finish(last); });
        });
      })();
    }).catch(function () { if (mine === run) again('לא הצלחתי להכין קוד. בדוק את החיבור לאינטרנט.'); });
  }
  function songCount(n) { return n === 1 ? 'שיר אחד' : n + ' שירים'; }
  // הטלוויזיה מראה רגע מה הגיע, ואז ממשיכה לבד
  function arrived(name, text, go) {
    var mine = ++run, h = make('h2', 'il-h il-name', '✓ ' + name);
    h.setAttribute('role', 'status');
    fill([h, make('p', 'il-got', text)]);
    setTimeout(function () { if (mine === run) go(); }, 2500);
  }
  function added(id, lists) { // מוסיפים לסוף פלייליסט קיים, בלי שירים שכבר נמצאים בו
    var all = [], n = 0, name = '';
    try { all = JSON.parse(localStorage.getItem('playlists')) || []; } catch (e) { /* אין רשימות */ }
    var next = all.map(function (p) {
      if (p.id !== id) return p;
      var songs = p.songs.slice();
      lists.forEach(function (l) {
        l.songs.forEach(function (s) {
          if (!songs.some(function (x) { return x.url === s.url; })) { songs.push(s); n++; }
        });
      });
      name = p.name;
      return Object.assign({}, p, { songs: songs });
    });
    if (!name) return finish(lists[0]); // הפלייליסט נמחק בינתיים ממכשיר אחר: לא מאבדים את מה שנשלח
    if (n) {
      try { localStorage.setItem('playlists', JSON.stringify(next)); } catch (e) { return arrived(name, 'אין מספיק מקום במכשיר, והשירים לא נשמרו.', function () { close(); }); }
      if (window.__setPlaylists) window.__setPlaylists(next);
    }
    arrived(name, n ? (n === 1 ? 'נוסף שיר אחד' : 'נוספו ' + n + ' שירים') : 'כל השירים האלה כבר נמצאים בפלייליסט.', function () { close(); });
  }
  // בטלפון: הפלייליסט מוכן, ושולחים אותו לטלוויזיה
  function send(list) {
    var mine = ++run, h = make('h2', 'il-h', 'שולח ' + toScreen + '…'), text = make('p'), acts = make('div', 'il-next');
    current = null;
    h.setAttribute('role', 'status');
    fill([h, text, acts]);
    ask({ id: toTv, list: list }).then(function () {
      if (mine !== run) return;
      h.textContent = '✓ נשלח ' + toScreen + ': ' + (toName || list.name);
      text.textContent = songCount(list.songs.length) + '. הם יופיעו שם תוך כמה שניות. אפשר לסגור את הדף הזה.';
    }, function (e) {
      if (mine !== run) return;
      var gone = e.message === '404';
      h.textContent = 'הפלייליסט לא נשלח ' + toScreen;
      text.textContent = gone ? 'תוקף הקוד הסתיים. אפשר לשמור את הפלייליסט כאן בטלפון, או לסרוק קוד חדש ולייבא שוב.' : 'בדוק את החיבור לאינטרנט ונסה שוב.';
      if (!gone) acts.append(button('נסה שוב', function () { send(list); }, 'il-main'));
      acts.append(button('שמור בטלפון', function () { finish(list); }, gone ? 'il-main' : ''));
      acts.firstChild.focus({ preventScroll: true });
    });
  }
  function show() {
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      body = make('div', 'il');
      page.append(window.ytParts.head('ייבוא רשימת שירים', 'סגור ייבוא', function () { close(); }), body);
      document.body.appendChild(page);
    }
    page.hidden = false;
    window.ytParts.setBehind(true);
  }
  function close(saved) {
    run++;
    if (toTv) { // סוגרים: מכאן זה ייבוא רגיל, לטלפון עצמו
      toTv = '';
      history.replaceState(null, '', location.pathname);
    }
    page.hidden = true;
    window.ytParts.setBehind(false);
    var b = document.querySelector('.il-open,.il-add') || !saved && document.querySelector('.menu-btn');
    if (b) b.focus({ preventScroll: true });
    else if (saved) document.querySelector('.my-songs').click(); // חזרנו מ-Spotify למסך הבית: מראים את הפלייליסט החדש
  }

  // ---------- צילום ששותף מאפליקציה אחרת (אנדרואיד, מגרסה 1.0.3) ----------
  // האפליקציה מחזיקה את הצילומים, והאתר מביא אותם ממנה. הם לא יוצאים מהמכשיר.
  var current = null, left = 0;
  function shared() {
    var app = window.ChordsTvApp, ids = [], text = '';
    try { text = app.takeSharedText().trim(); } catch (e) { /* דפדפן רגיל, או גרסה לפני 1.0.4 */ }
    if (text) return sharedLink(text);
    try { ids = JSON.parse(app.takeShared()); } catch (e) { return; } // דפדפן רגיל, או גרסה ישנה
    if (!ids.length) return;
    Promise.all(ids.map(function (id) {
      return fetch('/__shared/' + id, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.blob();
      }).catch(function () { return new Blob(); }); // צילום שלא נפתח ייספר עם אלה שלא נקראו
    })).then(function (files) {
      addShots(files);
    });
  }
  // קישור ששותף מאפליקציה אחרת, למשל פלייליסט מ-YouTube: ממשיכים לבד עד רשימת השירים
  function sharedLink(text) {
    show();
    var id = youtubeId(text);
    start('', id ? 'https://www.youtube.com/playlist?list=' + id : text);
    if (/https?:\/\//i.test(text)) current.go(); // טקסט רגיל רק מוצג, ולא נשלח לחיפוש בלי אישור
  }
  function addShots(files) {
    var was = page && !page.hidden && current;
    show();
    if (!was || !was.form) { // כבר במסך הזה: מוסיפים לרשימה שבו, כדי שאפשר יהיה לשתף צילום אחרי צילום
      var old = was ? was.get() : { name: '', text: '' };
      start(old.name, old.text);
    }
    current.add(files);
  }

  // photo: הגענו מלחיצה על "הוסף צילום מסך" במסך אחר, ולכן פותחים מיד את בחירת הצילום
  function start(name, text, photo) {
    run++;
    left = 0;
    var title = make('input'), area = make('textarea'), note = make('p', 'il-warn');
    title.value = name;
    title.placeholder = 'למשל: הופעה ביום חמישי';
    area.value = text;
    area.dir = 'auto';
    area.placeholder = 'אני ואתה - אריק איינשטיין\nWonderwall - Oasis';
    note.setAttribute('role', 'status');
    note.hidden = true;
    // קישור שהודבק באחד השדות: מסבירים מיד מה לעשות איתו. מחזיר true אם היה קישור.
    function aboutLink() {
      var all = title.value + '\n' + area.value, song = all.match(/https:\/\/open\.spotify\.com\/(?:[\w-]+\/)?track\/\S+/gi);
      note.hidden = !/https?:\/\/|spotify:/i.test(title.value) && !(/https?:\/\/|spotify:/i.test(area.value) && !parse(area.value).length);
      if (youtubeId(area.value)) {
        note.hidden = false;
        note.textContent = 'קישור לפלייליסט מ-YouTube. לחץ "מצא אקורדים".';
        return true;
      }
      if (note.hidden) return false;
      note.textContent = song && toTv ? 'זה קישור לשיר אחד. כאן צריך קישור לפלייליסט, או צילום של הרשימה.'
        : song ? (song.length > 1 ? 'אפשר לחפש קישור אחד בכל פעם. נתחיל מהראשון. ' : 'זה קישור לשיר אחד. לחץ כאן, והאקורדים שלו יופיעו בחיפוש. ')
        : /spotify/i.test(all) ? (spotify.ready ? 'זה לא קישור לפלייליסט. ב-Spotify פתח את הפלייליסט, ובחר "שיתוף" ואז "העתקת קישור".'
          : 'קישור לפלייליסט מ-Spotify. לחץ "מצא אקורדים", ונראה לך איך להביא את השירים.')
        : /youtu\.?be/i.test(all) ? 'זה לא קישור לפלייליסט. ב-YouTube פתח את הפלייליסט עצמו, לחץ "שיתוף" ואז "העתקת קישור".'
        : 'הקישור הזה לא מוביל לפלייליסט. אפשר להביא פלייליסט מ-YouTube, או לכתוב שמות של שירים, שיר בכל שורה.';
      if (song && !toTv) note.append(button('מצא אקורדים לשיר הזה', function () {
        close();
        var box = document.querySelector('form.search-pill input'); // משם ממשיך spotify-song.js
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(box, song[0]);
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }, 'il-link'));
      return true;
    }
    var acts = make('div', 'il-acts'), go = button('מצא אקורדים', function () {
      if (spotify.ready && spotify.playlistId(area.value)) return fromSpotify(title.value.trim(), area.value);
      if (youtubeId(area.value)) return fromYouTube(title.value.trim(), area.value);
      if (aboutLink()) {
        if (/spotify/i.test(title.value + area.value) && !note.querySelector('button') && !/\/track\//i.test(area.value)) return noLink(/https?:|spotify:/i.test(title.value) ? '' : title.value.trim(), title.value + '\n' + area.value);
        if (note.querySelector('button')) note.querySelector('button').click(); // קישור לשיר אחד: עוברים ישר לתוצאות שלו
        return;
      }
      var songs = parse(area.value);
      if (!songs.length) {
        note.hidden = false;
        note.textContent = 'כתוב או הדבק קודם את שמות השירים בתיבה הגדולה, שיר בכל שורה.';
        area.focus();
        return;
      }
      search(title.value.trim() || 'רשימה מיובאת', songs, area.value, songs.length);
    }, 'il-main');
    var field = fieldFor;
    // צילומי מסך של הפלייליסט: השמות נקראים במכשיר עצמו (screenshot.js) ונכנסים לתיבה, ושם אפשר לתקן אותם
    var mine = run, pick = make('input'), shot = button('📷 הוסף צילום מסך', function () {
      var app = window.ChordsTvApp;
      if (!app || app.canPickFiles && app.canPickFiles()) return pick.click();
      say('כדי לבחור צילום צריך את הגרסה החדשה של האפליקציה. סגור את האפליקציה, פתח אותה שוב ואשר את העדכון.');
    }, 'il-shot');
    function say(text) { note.hidden = false; note.textContent = text; }
    pick.type = 'file';
    pick.accept = 'image/*';
    pick.multiple = true;
    pick.hidden = true;
    pick.addEventListener('change', function () {
      var files = Array.prototype.slice.call(pick.files);
      pick.value = ''; // כדי שאפשר יהיה לבחור שוב את אותו צילום
      if (files.length) add(files);
    });
    // צילומים שהגיעו בזמן שהקודמים עוד נקראים מחכים לתורם
    var queue = Promise.resolve();
    function add(files) {
      left++;
      shot.disabled = go.disabled = true;
      queue = queue.then(function () { if (mine === run) return readAll(files); });
    }
    current = { form: true, add: add, go: function () { go.click(); }, get: function () { return { name: title.value, text: area.value }; } };
    function readAll(files) {
      var added = 0, bad = 0;
      return files.reduce(function (p, f, i) {
        return p.then(function () {
          if (mine !== run) return;
          say(files.length > 1 ? 'קורא צילום ' + (i + 1) + ' מתוך ' + files.length + '…' : 'קורא את הצילום… בפעם הראשונה זה לוקח קצת יותר.');
          return reader().then(function () { return window.readScreenshot(f); }).then(function (songs) {
            if (mine !== run) return;
            var have = parse(area.value).map(function (s) { return norm(s.a) + '|' + norm(s.b); });
            songs = songs.filter(function (s) { // הצילומים חופפים זה את זה בגלילה
              var k = norm(s.title) + '|' + norm(s.artist);
              return have.indexOf(k) < 0 && have.push(k);
            });
            added += songs.length;
            if (songs.length) area.value = (area.value.trim() + '\n' + songs.map(function (s) { return s.title + (s.artist ? ' - ' + s.artist : ''); }).join('\n')).trim();
          }).catch(function () { bad++; });
        });
      }, Promise.resolve()).then(function () {
        if (mine !== run) return;
        shot.disabled = go.disabled = --left > 0;
        say(added ? (added === 1 ? 'נוסף שיר אחד' : 'נוספו ' + added + ' שירים') + '. עבור על הרשימה ותקן שמות שנקראו לא נכון, ואז לחץ "מצא אקורדים".' + (bad ? ' ' + bad + ' מהצילומים לא נקראו.' : '')
          : bad ? 'לא הצלחתי לקרוא את הצילום. בדוק את החיבור לאינטרנט ונסה שוב.'
          : 'לא מצאתי שירים חדשים בצילום. צלם את מסך הפלייליסט ב-Spotify, כך שיראו את שמות השירים והזמרים.');
        area.scrollTop = area.scrollHeight;
        if (toTv && added && !bad && !left) go.click(); // שמות שנקראו לא נכון מתקנים ברשימת התוצאות
      });
    }
    [title, area].forEach(function (x) { x.addEventListener('input', aboutLink); });
    title.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
    acts.append(go);
    var linked = spotify.ready && spotify.signedIn(); // רק מי שכבר חיבר חשבון רואה את האפשרויות של Spotify
    var green = linked && button('♫ הפלייליסטים שלי ב-Spotify', function () { fromSpotify(title.value.trim(), ''); }, 'il-spot');
    if (tv) { // בשלט רק מקלידים שמות. קישורים וצילומים מוסיפים בסריקת הקוד.
      fill([make('p', '', 'כתוב שיר בכל שורה: שם השיר, מקף, ושם הזמר. האפליקציה תמצא להם אקורדים ותיצור פלייליסט חדש.'),
        field('שמות השירים', area), field('שם לפלייליסט החדש (לא חובה)', title), note, acts]);
      acts.append(button('חזרה לקוד', function () { onTv(); }));
      return area.focus({ preventScroll: true });
    }
    if (toTv) { // הגיעו מהקוד שבטלוויזיה: שתי לחיצות אפשריות, והתיבה נפתחת רק כשצריך אותה
      var big = make('div', 'il-next il-big'), manual = make('div'), typed = field('שמות השירים, או קישור לפלייליסט', area);
      var type = button('✏️ כתוב שמות של שירים', function () { box(); area.focus(); });
      var box = function () { manual.hidden = false; type.hidden = true; };
      acts.classList.add('il-wide');
      manual.append(typed, acts);
      manual.hidden = !text;
      type.hidden = !!text;
      shot.textContent = '📷 בחר צילום מהטלפון';
      shot.className = 'il-main';
      // הדפדפן לא מסר מה הועתק (Samsung Internet, למשל, עשוי להחזיר ריק): מדביקים ביד, וההמשך לבד
      var byHand = function () {
        box();
        big.hidden = hint.hidden = true;
        area.value = '';
        area.placeholder = 'לחיצה ארוכה כאן, ואז "הדבקה"';
        area.className = 'il-paste';
        area.dir = 'rtl';
        typed.firstChild.data = 'הדבק כאן את הקישור';
        say('הדפדפן לא מסר לי את מה שהעתקת. לחץ לחיצה ארוכה בתיבה ובחר "הדבקה". השירים יימצאו לבד.');
        var more = make('div', 'il-next');
        more.append(button('עוד לא העתקתי: פתח את YouTube', function () {
          window.open('https://www.youtube.com/feed/playlists', '_blank', 'noopener');
          say('ב-YouTube פתח את הפלייליסט, לחץ "שיתוף" ואז "העתקת קישור". חזור לכאן והדבק בתיבה.');
        }), button('חזרה', function () { start(title.value, ''); }));
        manual.append(more);
        area.focus();
      };
      var pasted = function (t) {
        t = t.trim();
        if (!t) return byHand();
        area.value = t;
        if (/https?:\/\/|spotify:/i.test(t)) return go.click();
        box(); // טקסט רגיל לא נשלח לחיפוש לבד: אולי הועתק משהו פרטי
        say('זה לא קישור. אם אלה שמות של שירים, לחץ "מצא אקורדים".');
      };
      // מה שהועתק יכול להיות קישור, וגם צילום מסך: יש טלפונים שמעתיקים כל צילום לבד
      var copied = function () {
        var c = navigator.clipboard;
        function text() { return c.readText().then(function (t) { if (mine === run) pasted(t); }); }
        if (!c || !c.readText) return Promise.reject();
        if (!c.read) return text();
        return c.read().then(function (items) {
          if (mine !== run) return;
          var kind = '', item = items.filter(function (x) { return x.types.indexOf('text/plain') >= 0; })[0];
          if (item) return item.getType('text/plain').then(function (b) { return b.text(); }).then(function (t) { if (mine === run) pasted(t); });
          item = items.filter(function (x) { return kind = x.types.filter(function (k) { return /^image\//.test(k); })[0]; })[0];
          if (item) return item.getType(kind).then(function (b) { if (mine === run) addShots([b]); });
          return text();
        }, text);
      };
      var before = area.value.length;
      area.addEventListener('input', function () { // קישור שהודבק ביד: ממשיכים לבד
        var jump = area.value.length - before;
        before = area.value.length;
        if (jump > 15 && (youtubeId(area.value) || /open\.spotify\.com\/\S*playlist\//i.test(area.value))) go.click();
      });
      big.append(button('📋 הדבק את מה שהעתקתי', function () {
        copied().catch(function () { if (mine === run) byHand(); });
      }, 'il-main'), shot, type);
      var hint = make('p', 'il-dim', 'קישור מתאים לפלייליסט מ-YouTube. ל-Spotify בחר צילום של הרשימה, ואפשר לבחור כמה צילומים יחד.');
      var h = make('h2', 'il-h il-name', '✓ הטלפון מחובר ' + toScreen);
      h.setAttribute('role', 'status');
      fill([h, make('p', 'il-got', toName ? 'מה להוסיף לפלייליסט "' + toName + '"?' : 'מה להוסיף?'), big, note, manual, pick, hint, make('p', 'il-dim', '💡 כאן מוסיפים רשימה חדשה. ' + SAVED)]);
      big.firstChild.focus({ preventScroll: true });
      if (photo) shot.click();
      return;
    }
    fill([
      green,
      make('p', '', (green ? 'הדבק קישור לפלייליסט מ-Spotify, הוסף צילום מסך או כתוב שמות של שירים.' : 'צלם את הפלייליסט ב-Spotify והוסף כאן את הצילום, או כתוב שמות של שירים, שיר בכל שורה: שם השיר, מקף, ושם הזמר.') + ' האפליקציה תמצא להם אקורדים ותיצור פלייליסט חדש.'),
      shot, pick,
      field(linked ? 'הדבק כאן קישור לפלייליסט מ-Spotify' : 'הדבק קישור לפלייליסט מ-YouTube, או שמות שירים', area),
      linked ? null : make('p', 'il-dim', 'מ-Spotify עובד כאן קישור לשיר אחד. לפלייליסט שלם הדבק את הקישור ולחץ "מצא אקורדים", או הוסף למעלה צילום מסך.'), field('שם לפלייליסט החדש (לא חובה)', title), note, acts,
      make('p', 'il-dim', 'אפשר גם להדביק טבלה עם עמודות של שיר ואמן. עד ' + MAX + ' שירים בפעם אחת.'),
      spotify.signedIn() ? button('התנתק מ-Spotify', function () { spotify.signOut(); start(title.value, area.value); }, 'il-out') : null,
    ]);
    (green || shot).focus({ preventScroll: true });
    if (photo) shot.click();
  }

  // לחצו "מצא אקורדים" עם קישור לפלייליסט ב-Spotify. אסור לנו לקרוא ממנו את השירים, ולכן פותחים אותו
  // ב-Spotify ומסבירים איך מביאים אותם בצילום מסך. ההסבר תלוי במכשיר.
  function noLink(name, link) {
    run++;
    current = { get: function () { return { name: name, text: '' }; } };
    var app = window.ChordsTvApp, id = spotify.playlistId && spotify.playlistId(link || ''), acts = make('div', 'il-next');
    var canShare = !!(app && app.takeShared), phone = !!app || matchMedia('(pointer: coarse)').matches, mac = /^Mac/.test(navigator.platform);
    if (id) acts.append(button('פתח את הפלייליסט ב-Spotify', function () {
      // האפליקציה פותחת בדפדפן רק כתובות של האתר שלנו, והאתר מעביר ל-Spotify (vercel.json)
      if (app && app.openBrowser) app.openBrowser(location.origin + '/open-spotify/' + id);
      else window.open('https://open.spotify.com/playlist/' + id, '_blank', 'noopener');
    }, 'il-main'));
    var steps = canShare ? ['צלם את המסך, כך שיראו את שמות השירים והזמרים.', 'לחץ על "שיתוף" בצילום.', 'בחר "אקורדים". השירים ייכנסו לכאן לבד.']
      : phone ? ['צלם את המסך, כך שיראו את שמות השירים והזמרים.', 'חזור לכאן.', 'לחץ "' + (toTv ? 'בחר צילום מהטלפון' : 'הוסף צילום מסך') + '" ובחר את הצילום.']
      : ['לחץ במקלדת ' + (mac ? 'Command + Control + Shift + 4' : 'Windows + Shift + S') + ', וסמן בעכבר את רשימת השירים.', 'חזור לכאן.', 'לחץ ' + (mac ? 'Command' : 'Ctrl') + ' + V. השירים ייכנסו לבד.'];
    var list = make('ol', 'il-steps');
    steps.forEach(function (t) { list.append(make('li', '', t)); });
    var photo = button(toTv ? '📷 בחר צילום מהטלפון' : '📷 הוסף צילום מסך', function () { start(name, '', true); });
    var names = button('✏️ כתוב את שמות השירים', function () {
      start(name, toTv ? ' ' : '');
      body.querySelector('textarea').focus();
    });
    var other = make('div', 'il-next');
    other.append(photo, names);
    var h = make('h2', 'il-h', 'עוד צעד אחד: צילום של הפלייליסט');
    h.setAttribute('role', 'status');
    fill([h, make('p', '', 'Spotify לא מאפשרת לאפליקציות אחרות לקרוא את השירים מהקישור, ולכן עוד לא נוצר פלייליסט.' + (toTv ? ' כבר יש לך צילום של הרשימה? לחץ "בחר צילום מהטלפון".' : '')), acts.firstChild && acts, list,
      make('p', 'il-dim', 'ברשימה ארוכה גלול וצלם שוב. כל הצילומים מתווספים לאותה רשימה.'), other]);
    (acts.firstChild || names).focus({ preventScroll: true });
  }
  // במחשב: צילום שהועתק (Windows + Shift + S) נכנס בהדבקה
  document.addEventListener('paste', function (e) {
    if (!page || page.hidden || !current) return;
    var files = Array.prototype.filter.call(e.clipboardData && e.clipboardData.files || [], function (f) { return /^image\//.test(f.type); });
    if (!files.length) return;
    e.preventDefault();
    addShots(files);
  });

  // ---------- קישור לפלייליסט של YouTube ----------
  function youtubeId(text) {
    var m = /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/\S*[?&]list=([\w-]{10,64})/i.exec(text);
    return m && m[1];
  }
  // "Oasis - Wonderwall (Official Video) [HD]" בערוץ של Oasis: מורידים את התוספות, ומפרידים בין השיר לזמר
  function fromVideo(v) {
    var t = v.title.replace(/\s*[([{][^)\]}]*[)\]}]/g, ' ').replace(/\s*[|｜].*$/, '')
      .replace(/\s+(official (music )?(video|audio)|lyrics?( video)?|hd|hq|4k|הקליפ הרשמי|קליפ רשמי|מילים)\s*$/i, '').replace(/\s+/g, ' ').trim() || v.title;
    var parts = t.split(/\s*[-–—]\s+|\s+[-–—]\s*/).filter(Boolean), topic = /^(.*) - Topic$/.exec(v.channel);
    if (topic) return { a: t, b: topic[1], sure: true }; // ערוץ אוטומטי של YouTube: שם הסרטון הוא שם השיר
    if (parts.length > 1) return { a: parts.slice(1).join(' - '), b: parts[0], sure: false };
    return { a: t, b: '', sure: true };
  }
  function fromYouTube(name, link) {
    var mine = ++run, id = youtubeId(link);
    function say(text, again) {
      var acts = make('div', 'il-acts'), p = make('p', '', text);
      p.setAttribute('role', 'status');
      if (again) acts.append(button('נסה שוב', function () { fromYouTube(name, link); }, 'il-main'));
      acts.append(button('חזרה', function () { start(name, link); }));
      fill([p, acts]);
      acts.firstChild.focus({ preventScroll: true });
    }
    say('קורא את הפלייליסט מ-YouTube…');
    fetch('/api/playlist?list=' + encodeURIComponent(id)).then(function (r) {
      if (mine !== run) return;
      if (r.status === 404) return say('YouTube לא מצאה את הפלייליסט. אולי הוא פרטי. ב-YouTube אפשר לשנות אותו ל"ציבורי" או ל"לא רשום", ולנסות שוב.');
      if (!r.ok) return say('YouTube לא ענתה. נסה שוב בעוד כמה דקות.', true);
      return r.json().then(function (d) {
        if (mine !== run) return;
        if (!d.songs.length) return say('אין בפלייליסט הזה שירים.');
        search(name || d.name || 'רשימה מ-YouTube', d.songs.map(fromVideo), link, d.total, 'https://www.youtube.com/playlist?list=' + id, 'YouTube');
      });
    }).catch(function () { if (mine === run) say('אין חיבור לאינטרנט. נסה שוב.', true); });
  }

  // ---------- קישור של Spotify ----------
  var WHY = {
    denied: 'Spotify לא אישרה את הקריאה. היא מתירה אותה רק לבעל האפליקציה ולעוד 5 אנשים שהוא הוסיף. אפשר תמיד להדביק את שמות השירים.',
    missing: 'Spotify לא מצאה את הפלייליסט. אולי הוא פרטי, או רשימה ש-Spotify עצמה עורכת, ואותן אי אפשר לקרוא.',
    busy: 'Spotify לא ענתה. נסה שוב בעוד כמה דקות.',
    late: 'תוקף הברקוד הסתיים.',
    empty: 'אין בפלייליסט הזה שירים.',
  };
  // link ריק: מציגים את הפלייליסטים של המשתמש, והוא בוחר מתוכם
  function fromSpotify(name, link) {
    var app = window.ChordsTvApp, mine = ++run;
    var back = button('חזרה', function () { start(name, link); });
    function alive() { return mine === run; }
    function say(text, main, extra, photo) {
      var acts = make('div', 'il-acts'), p = make('p', '', text);
      p.setAttribute('role', 'status');
      if (main) acts.append(main);
      acts.append(back);
      fill([logo(), p, extra, acts]);
      if (photo) acts.append(button('📷 הוסף צילום מסך במקום', function () { start(name, '', true); }));
      acts.firstChild.focus({ preventScroll: true });
    }
    function wrong(e) {
      if (!alive()) return;
      if (e.kind === 'login') login(); else say(WHY[e.kind] || WHY.busy, button('נסה שוב', function () { fromSpotify(name, link); }, 'il-main'));
    }
    function login() {
      if (app) return remote();
      say('התחבר פעם אחת לחשבון Spotify שלך. הסיסמה מוקלדת רק אצל Spotify, והאישור הוא לקריאת פלייליסטים בלבד. החיבור פתוח כרגע רק לבעל האפליקציה. לכל השאר יש צילום מסך.',
        button('התחבר ל-Spotify', function () { spotify.signIn({ name: name, link: link }); }, 'il-main'), null, true);
    }
    // באפליקציה (בטלוויזיה ובטלפון) מאשרים בדפדפן, והאישור חוזר לכאן לבד
    function remote() {
      say('מכין את החיבור…');
      spotify.remote().then(function (r) {
        if (!alive()) return;
        var box = make('div', 'il-pair'), qr = make('div', 'il-qr'), text = make('div');
        qr.innerHTML = r.qr; // ציור הברקוד, מהשרת שלנו
        text.append(make('p', '', tv ? 'סרוק את הברקוד במצלמת הטלפון, ואשר שם את החיבור.' : 'לחץ על הכפתור ואשר בדפדפן. אפשר גם לסרוק את הברקוד מטלפון אחר.'),
          make('p', '', 'ודא שבטלפון מופיע המספר:'), make('b', 'il-code', r.check),
          make('p', 'il-dim', 'המסך הזה יתעדכן לבד. החיבור פתוח כרגע רק לבעל האפליקציה.'));
        box.append(qr, text);
        say(tv ? 'חיבור ל-Spotify בלי להקליד סיסמה בשלט' : 'חיבור ל-Spotify',
          !tv && app.openBrowser ? button('התחבר בדפדפן', function () { app.openBrowser(r.link); }, 'il-main') : null, box, !tv);
        return r.wait(alive).then(function () { if (alive()) fromSpotify(name, link); });
      }).catch(wrong);
    }
    if (!spotify.signedIn()) return login();
    if (link) return read(spotify.playlistId(link), link);
    say('מביא את הפלייליסטים שלך מ-Spotify…');
    spotify.lists().then(function (all) {
      if (!alive()) return;
      if (!all.length) return say('אין פלייליסטים בחשבון Spotify הזה.');
      var ul = make('ul', 'il-rows il-lists'), acts = make('div', 'il-acts');
      all.forEach(function (p) {
        var li = make('li', 'il-row'), text = make('span', 'il-text'), title = make('b', '', p.name);
        var b = button('', function () { mine = ++run; read(p.id, ''); }, 'il-top');
        title.dir = 'auto';
        text.append(title, make('small', '', p.count >= 0 ? (p.count === 1 ? 'שיר אחד' : p.count + ' שירים') : ''));
        b.append(make('span', 'il-mark', '♫'), text);
        li.append(b);
        ul.append(li);
      });
      acts.append(back);
      fill([logo(), make('p', '', 'הפלייליסטים שלך ב-Spotify. בחר אחד, והאפליקציה תמצא לו אקורדים.'), ul, acts]);
      ul.querySelector('button').focus({ preventScroll: true });
    }).catch(wrong);

    function read(id, text) {
      say('קורא את הפלייליסט מ-Spotify…');
      spotify.load(id).then(function (list) {
        if (!alive()) return;
        if (!list.songs.length) return say(WHY.empty);
        search(name || list.name || 'רשימה מ-Spotify', list.songs, text, list.total, 'https://open.spotify.com/playlist/' + id);
      }).catch(wrong);
    }
  }

  function fieldFor(text, input) {
    var l = make('label', 'il-field', text);
    l.append(input);
    return l;
  }
  function search(name, songs, text, total, source, site) {
    current = { get: function () { return { name: name, text: text }; } };
    var mine = ++run, cut = total - MAX, done = 0, at = 0;
    songs = songs.slice(0, MAX);
    var status = make('p'), list = make('ol', 'il-rows'), acts = make('div', 'il-acts');
    status.setAttribute('role', 'status');
    var title = toTv && !toName && make('input'); // נשלח לטלוויזיה: השם נבחר כאן, אחרי שרואים את השירים
    if (title) { title.value = name; title.setAttribute('aria-label', 'שם הפלייליסט'); }
    var save = button('', function () { keep(title && title.value.trim() || name); }, 'il-main');
    if (toTv) acts.className = 'il-next';
    // שירים שלא נמצאו כי אתר לא ענה: מחפשים שוב רק אותם
    var retry = button('', function () {
      var again = missed();
      resting = {};
      done -= again.length;
      again.forEach(function (r) { r.state = 'wait'; r.open = false; draw(r); });
      count();
      save.parentNode.querySelector('button:not(:disabled):not([hidden])').focus({ preventScroll: true });
      (function next() {
        var part = again.splice(0, 3); // בקבוצות קטנות, כדי לא להעמיס שוב
        if (!part.length || mine !== run) return;
        Promise.all(part.map(function (r) { return resolve(r, function () { return mine === run; }).then(function () { done++; count(); }); })).then(next);
      })();
    });
    function missed() { return rows.filter(function (r) { return !r.gone && r.state === 'none' && r.failed; }); }
    retry.hidden = true;
    acts.append(save, retry, button('חזרה לרשימה', function () { start(title ? title.value : name, text); }));
    rows = songs.map(function (want) {
      var row = { want: want, state: 'wait', hits: [], pick: null, el: make('li', 'il-row'), open: false };
      row.changed = count;
      list.appendChild(row.el);
      draw(row);
      return row;
    });
    var from = source && make('a', 'il-dim', 'שמות השירים מ-' + (site || 'Spotify') + ': ' + name);
    if (from) { from.href = source; from.target = '_blank'; from.rel = 'noopener'; }
    var S = window.__chordsSync, app = window.ChordsTvApp; // בטלפון: מה צריך כדי שהרשימה תגיע גם לטלוויזיה
    var sync = app && !tv && !toTv && S && make('p', 'il-dim', S.signedIn() ? '📺 אחרי השמירה הרשימה תופיע גם בטלוויזיה, אם היא מחוברת לאותו חשבון Google.' : '📺 כדי שהרשימה תופיע גם בטלוויזיה, התחבר בשני המכשירים לאותו חשבון Google (בתפריט הצדדי).');
    fill([status, sync, from && !site && logo(), from, cut > 0 ? make('p', 'il-warn', 'הרשימה ארוכה: נלקחו ' + MAX + ' השירים הראשונים, ו-' + cut + ' לא נכללו.') : null, title && fieldFor('שם הפלייליסט', title), acts, list]);
    acts.lastChild.focus({ preventScroll: true });
    function count() {
      if (mine !== run) return;
      var here = rows.filter(function (r) { return !r.gone; }), gone = rows.length - here.length;
      var ready = here.filter(function (r) { return r.pick; }).length, busy = done < rows.length;
      var check = here.filter(function (r) { return r.state === 'check'; }).length, none = here.filter(function (r) { return r.state === 'none'; }).length;
      status.textContent = busy ? 'מוצא אקורדים… ' + done + ' מתוך ' + rows.length + '. אפשר להמשיך לגלול בינתיים.'
        : 'סיימתי. נמצאו אקורדים ל-' + ready + ' מתוך ' + here.length + '.' + (gone ? (gone === 1 ? ' הסרת שיר אחד.' : ' הסרת ' + gone + ' שירים.') : '') + (check ? ' ' + check + ' מסומנים ב-? וכדאי לבדוק אותם.' : '') + (none ? ' שירים בלי אקורדים לא ייכנסו לפלייליסט.' : '');
      save.textContent = busy ? 'שמירה (עוד רגע…)' : (toTv ? 'שלח ' + toScreen + ': ' : 'צור פלייליסט עם ') + songCount(ready);
      save.disabled = busy || !ready;
      var lost = busy ? 0 : missed().length;
      retry.hidden = !lost;
      retry.textContent = '🔄 חפש שוב ' + (lost === 1 ? 'שיר אחד' : lost + ' שירים');
      if (lost) status.textContent += ' אחד האתרים עמוס כרגע ולא ענה על ' + (lost === 1 ? 'שיר אחד' : lost + ' שירים') + '. אפשר לחכות דקה ולחפש אותם שוב.';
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

  // X אדום כציור ולא כתו: מקש החזרה בשלט לוחץ על כפתור שכתוב בו ✕
  var X = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  function remove(row, gone) {
    row.gone = gone;
    row.open = false;
    draw(row);
    row.el.querySelector(gone ? '.il-back' : '.il-del').focus({ preventScroll: true });
    row.changed();
  }
  function draw(row) {
    var focus = row.el.contains(document.activeElement), w = row.want, p = row.pick;
    var asked = w.a + (w.b ? ' - ' + w.b : '');
    if (row.gone) { // השיר הוסר: נשארת במקומו שורה דקה, כדי שאפשר יהיה להתחרט
      var was = make('span', 'il-was', 'הוסר: ' + (p ? p.title : asked)), back = button('↩ בטל', function () { remove(row, false); }, 'il-back');
      back.setAttribute('aria-label', 'החזר לרשימה: ' + (p ? p.title : asked));
      row.el.className = 'il-row il-gone';
      row.el.textContent = '';
      var thin = make('div', 'il-line');
      thin.append(was, back);
      row.el.append(thin);
      if (focus) back.focus({ preventScroll: true });
      return;
    }
    var top = button('', function () {
      if (row.state === 'wait') return;
      row.open = !row.open;
      draw(row);
    }, 'il-top');
    var text = make('span', 'il-text'), title = make('b', '', p ? p.title + (p.artist ? ' - ' + p.artist : '') : asked);
    title.dir = 'auto';
    text.append(title, make('small', '', row.state === 'wait' ? 'ממתין…'
      : row.state === 'none' ? (row.failed ? 'אחד האתרים לא ענה. לחץ כדי לנסות שוב' : row.hits.length ? 'נמצא רק אצל אמן אחר. לחץ כדי לבחור' : 'לא נמצאו אקורדים')
      : row.state === 'check' ? 'ביקשת: ' + asked : p.site));
    top.append(make('span', 'il-mark', { wait: '…', ok: '✓', check: '?', none: '–' }[row.state]), text);
    if (row.state !== 'wait') {
      top.append(make('span', 'il-more', row.open ? '▴' : 'החלף ▾'));
      top.setAttribute('aria-expanded', row.open);
    }
    row.el.className = 'il-row il-' + row.state;
    row.el.textContent = '';
    var line = make('div', 'il-line'), del = button('', function () { remove(row, true); }, 'il-del');
    del.innerHTML = X;
    del.title = 'הסר מהרשימה';
    del.setAttribute('aria-label', 'הסר מהרשימה: ' + (p ? p.title : asked));
    line.append(top, del);
    row.el.appendChild(line);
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
      if (r.gone || !r.pick || seen[r.pick.url]) return;
      seen[r.pick.url] = true;
      songs.push({ url: r.pick.url, title: r.pick.title, artist: r.pick.artist });
    });
    var id = '';
    while (id.length < 8) id += Math.random().toString(36).slice(2, 10 - id.length);
    var list = { id: id, name: name, songs: songs };
    if (toTv) send(list); else finish(list);
  }
  function store(list) {
    var lists = [];
    try { lists = JSON.parse(localStorage.getItem('playlists')) || []; } catch (e) { /* אין עדיין רשימות */ }
    lists = lists.concat({ id: list.id, name: list.name, songs: list.songs, addedAt: Date.now() });
    try {
      localStorage.setItem('playlists', JSON.stringify(lists)); // מכאן גם הסנכרון יודע שיש פלייליסט חדש
    } catch (e) {
      body.firstChild.textContent = 'אין מספיק מקום במכשיר, והפלייליסט לא נשמר.';
      return false;
    }
    if (window.__setPlaylists) window.__setPlaylists(lists); else location.reload();
    return true;
  }
  function finish(list) {
    if (!store(list)) return;
    var name = list.name;
    close(true);
    setTimeout(function () { // פותחים את הפלייליסט החדש. הוא הראשון ברשימה, גם אם יש עוד אחד באותו שם.
      var card = Array.prototype.filter.call(document.querySelectorAll('.pl-view .pl-card'), function (c) {
        return c.querySelector('.r-title').textContent === name;
      })[0];
      if (card) card.click();
      if (card && tv) setTimeout(function () { // הסימון של השלט על "נגן מההתחלה"
        var play = Array.prototype.filter.call(document.querySelectorAll('.pl-view button'), function (b) { return /נגן מההתחלה/.test(b.textContent); })[0];
        if (play && !document.querySelector('.bt:not([hidden])')) play.focus();
      }, 150);
    }, 150);
  }

  // ---------- הכפתור במסך הפלייליסטים ----------
  function addButton() {
    var form = document.querySelector('.pl-view>.pl-new'), old = document.querySelector('.il-open');
    if (!form && old) old.remove(); // נפתח פלייליסט אחד: הכפתור שייך רק למסך הרשימות
    if (!form || old) return;
    form.after(button('⬇ ייבוא רשימת שירים', open, 'il-open'));
  }
  // בטלוויזיה, בתוך פלייליסט שמותר לערוך: הוספת שירים אליו מהטלפון
  function addMore() {
    var view = tv && document.querySelector('.pl-view[data-id]'), head = view && view.querySelector('.pl-sub'), old = document.querySelector('.il-add');
    var ok = head && !view.classList.contains('sh-lock');
    if (old && (!ok || old.parentNode !== head)) { old.remove(); old = null; }
    if (!ok || old) return;
    head.append(button('📱 הוסף מהטלפון', function () {
      var id = view.dataset.id, p = (JSON.parse(localStorage.getItem('playlists')) || []).filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      show();
      onTv(p);
    }, 'il-add'));
  }
  // "חיבור ל-Spotify" בתפריט הצדדי: ישר אל הפלייליסטים, או אל ההתחברות
  function addMenuItem() {
    var panel = document.querySelector('.menu-panel');
    if (!spotify.ready || !panel || panel.querySelector('.il-menu')) return;
    var items = panel.querySelectorAll('.menu-item:not(.tv-exit)');
    if (!items.length) return;
    var b = make('button', 'menu-item il-menu'), label = make('span', 'menu-text', 'חיבור ל-Spotify');
    label.appendChild(make('small', '', 'אקורדים לפלייליסטים שלך'));
    b.append(make('span', 'menu-icon', '♫'), label);
    b.addEventListener('click', function () {
      panel.querySelector('.menu-head button').click();
      show();
      fromSpotify('', '');
    });
    items[items.length - 1].after(b);
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(function () { addButton(); addMore(); addMenuItem(); }).observe(document.documentElement, { childList: true, subtree: true });
  addButton();
  addMenuItem();
  var waiting = spotify.ready && spotify.pending(); // חזרנו עכשיו מההתחברות ל-Spotify: ממשיכים מאותו מקום
  if (waiting) { show(); fromSpotify(waiting.name, waiting.link); }
  window.__importShared = shared; // האפליקציה קוראת לזה כשמשתפים אליה בזמן שהיא פתוחה
  shared();
  if (toTv && !tv) { // סרקו את הקוד שבטלוויזיה
    show();
    fill([make('p', '', 'בודק את הקוד…')]);
    ask({ id: toTv, hello: true }).then(function (a) { toName = a.title; if (!a.tv) toScreen = 'למכשיר השני'; start('', ''); }, function (e) {
      if (e.message !== '404') return start('', ''); // אין קליטה לרגע: אפשר להתחיל, ולשלוח בסוף
      fill([make('h2', 'il-h', 'תוקף הקוד הסתיים'), make('p', '', 'סגור את מסך הקוד במכשיר השני, פתח אותו שוב, וסרוק את הקוד החדש.')]);
    });
  }
  window.__importList = { open: open, receive: function () { show(); onTv(); }, fromVideo: fromVideo, youtubeId: youtubeId, parse: parse, look: look, plain: plain };
})();
