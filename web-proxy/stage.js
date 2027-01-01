// מצב הופעה: השיר לבדו על מסך שחור, באותיות גדולות, עם מעבר לשיר הבא בפלייליסט.
//  * "כל השיר" - כמו דף מודפס: עד 3 טורים, באותיות הכי גדולות שנכנסות. שיר ארוך מאוד מתחלק לדפים.
//  * "גלילה" - טור אחד שנגלל לבד.
// כל מכשיר זוכר לעצמו את הבחירה, את גודל האותיות ואת המהירות (stageView).
// השורות נקראות ממסך השיר של האתר, שנשאר פתוח מאחור. לכן טרנספוז והגדרות של השיר נשמרים גם כאן.
(function () {
  if (!window.ytParts) return;
  var make = window.ytParts.make, MAX_COLS = 3, GAP = 28;
  var tv = false;
  try { tv = / TV$/.test(window.ChordsTvApp.model()); } catch (e) { /* לא באפליקציה */ }
  var phone = !tv && Math.min(screen.width, screen.height) < 560;
  var view = { mode: phone ? 'scroll' : 'page', size: 1, speed: 1, font: 'heebo', bold: true };
  // גופנים לבחירה. הראשון הוא ברירת המחדל: אותיות דומות (ד/ר, ה/ח, ם/ס) נבדלות בו היטב, והוא צר, ולכן השיר נכנס באותיות גדולות יותר.
  // הקבצים בתיקייה fonts/. כל הגופנים חופשיים לשימוש (OFL). להוספת גופן: שורה כאן ושני קבצים שם.
  var FONTS = [['heebo', 'Heebo', 'ברור וחסכוני במקום'], ['rubik', 'Rubik', 'עבה ומעוגל'], ['noto', 'Noto Sans', 'רחב ומרווח'], ['assistant', 'Assistant', 'דק ועדין'], ['', 'הגופן של המכשיר', '']];
  function family(id) { return (id ? '"Stage ' + id + '",' : '') + 'system-ui,sans-serif'; }
  try {
    var kept = JSON.parse(localStorage.getItem('stageView')) || {};
    if (kept.mode === 'page' || kept.mode === 'scroll') view.mode = kept.mode;
    if (kept.size >= 0.6 && kept.size <= 2.5) view.size = kept.size;
    if (FONTS.some(function (f) { return f[0] === kept.font; })) view.font = kept.font;
    if (typeof kept.bold === 'boolean') view.bold = kept.bold;
    if (kept.speed >= 0.2 && kept.speed <= 4) view.speed = kept.speed;
  } catch (e) { /* אין זיכרון במכשיר */ }
  function keep() { try { localStorage.setItem('stageView', JSON.stringify(view)); } catch (e) { /* אין זיכרון במכשיר */ } }

  var CSS =
    FONTS.filter(function (f) { return f[0]; }).map(function (f) {
      return [['hebrew', 'U+0590-05FF,U+200C-2010,U+20AA,U+FB1D-FB4F'], ['latin', 'U+0000-00FF,U+2000-200B,U+2011-206F']].map(function (x) {
        return '@font-face{font-family:"Stage ' + f[0] + '";src:url(/fonts/' + f[0] + '-' + x[0] + '.woff2) format("woff2");font-weight:100 900;font-display:swap;unicode-range:' + x[1] + '}';
      }).join('');
    }).join('') +
    '.sg{--c:#5b96ff;position:fixed;inset:0;z-index:39;display:flex;flex-direction:column;gap:10px;box-sizing:border-box;background:#000;color:#fff;direction:rtl;' +
    'padding:calc(12px + env(safe-area-inset-top)) 22px calc(12px + env(safe-area-inset-bottom));font-family:"Stage heebo",system-ui,sans-serif}' +
    '.sg[hidden],.sg [hidden]{display:none!important}' +
    '.sg button{font:700 16px "Stage heebo",system-ui,sans-serif;color:#fff;cursor:pointer;min-height:44px;padding:0 14px;border:1px solid var(--c,#5b96ff);border-radius:22px;background:#000}' +
    '.sg button:disabled{opacity:.35;cursor:default}' +
    '.sg-top,.sg-tools,.sg-foot{display:flex;align-items:center;gap:10px;flex:none}' +
    '.sg-name{flex:1;min-width:0}.sg-name b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:24px;font-weight:800;line-height:1.2}' +
    '.sg-name span{color:#b4b4bc;font-size:15px}' +
    '.sg .sg-on{background:#1b2436;color:#9dbfff}.sg .sg-x{--c:#26262b;background:#26262b;width:44px;padding:0;flex:none}' +
    '.sg-tools button{white-space:nowrap}.sg .sg-pick{--c:#a78bfa}.sg-size{--c:#ff7ac0;direction:ltr;display:flex;gap:6px}.sg-speed{--c:#4fd8d0;display:flex;gap:6px}.sg-pages{--c:#ffc629;display:flex;gap:6px;align-items:center}' +
    '.sg-box{flex:1;min-height:0;position:relative;overflow:hidden}.sg-box.sg-scroll{overflow-y:auto;scrollbar-width:none}.sg-box::-webkit-scrollbar{display:none}' +
    '.sg-song{column-gap:' + GAP + 'px;column-fill:auto;font-weight:650;line-height:1.18}' +
    '.sg-page .sg-song{height:100%}.sg-scroll .sg-song{max-width:900px;margin:0 auto;padding-bottom:60vh}' +
    '.sg-l{display:flex;flex-wrap:wrap;align-items:flex-end;break-inside:avoid;padding-bottom:.16em}' +
    '.sg-s{display:inline-flex;flex-direction:column;align-items:flex-start;white-space:pre}' +
    '.sg-c{color:#ffc629;font-weight:800;padding-inline-end:.3em;min-height:1.18em;direction:ltr;unicode-bidi:isolate}' +
    '.sg-t{display:block;white-space:pre-wrap;break-inside:avoid}.sg-r{white-space:pre;direction:ltr;text-align:start;overflow:hidden}' +
    '.sg-h{display:block;color:#57b8ff;font-size:.82em;font-weight:800;break-after:avoid;break-inside:avoid;padding-top:.15em}.sg-h.sg-ch{color:#3ddc84}' +
    '.sg-e{height:.55em}.sg-song[dir=rtl]>.sg-t.sg-c{text-align:right}' +
    // קטן ועדין באמצע, בלי פס ובלי משטח צבע מלא: העין צריכה להישאר על השיר (בקשת המשתמש, 1.1.2027)
    '.sg-foot{justify-content:center;gap:8px}.sg-foot button{--c:#5b96ff;display:flex;align-items:center;gap:8px;min-width:0;min-height:42px;padding:0 16px;border-width:2px;background:#141417;color:#d6d6dc;font-size:15px;font-weight:500}' +
    '.sg-foot .sg-next{--c:#3ddc84;max-width:min(420px,65vw)}.sg-next b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#7ee2a8;font-weight:700}' +
    '.sg-foot svg{flex:none;width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}' +
    '.sg-thin .sg-song{font-weight:450}.sg-thin .sg-c{font-weight:700}' +
    '.sg-fonts{position:absolute;inset:0;z-index:2;overflow-y:auto;padding:16px 22px;background:#000}.sg-fonts>div{max-width:720px;margin:0 auto 10px}' +
    '.sg-fonts h2{flex:1;margin:0;font-size:22px}.sg .sg-font{--c:#4a4a52;display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;margin-bottom:8px;padding:8px 18px;border-radius:16px;text-align:start}' +
    '.sg .sg-font.sg-on{--c:#ffc629;background:#000;color:#fff}.sg-font small{display:block;color:#b4b4bc;font:400 14px "Stage heebo",system-ui,sans-serif}.sg-font em{font-style:normal;font-size:24px;direction:rtl}.sg-font em i{font-style:normal;color:#ffc629}' +
    '.sg-wait{position:absolute;inset:0;display:grid;place-items:center;font-size:22px;color:#b4b4bc}' +
    'html.tv-keys .sg button:focus{outline:4px solid #fff!important;outline-offset:2px!important}' +
    'html.sg-open-now .tl-chip{z-index:42;bottom:84px}' +
    '.pills-top>.pill.sg-open{order:-1;--c:#ffc629;border-color:#ffc629}' +
    '@media(max-width:700px){.sg{padding-inline:12px;gap:8px}.sg-name b{font-size:20px}.sg-tools{flex-wrap:wrap}.sg button{padding:0 11px;font-size:15px}}' +
    // מסך נמוך (טלוויזיה, טלפון לרוחב): הכפתורים עולים לשורת הכותרת, ונשאר יותר מקום לשיר
    '@media(max-height:600px){.sg{padding-block:8px;gap:6px}.sg-name b{font-size:20px}.sg button,.sg-foot button{min-height:36px}.sg .sg-x{width:38px}}' +
    '@media print{.sg,.sg-open{display:none!important}}';

  // ---------- קריאת השיר מהאתר ----------
  function text(el) { return (el.textContent || '').replace(/\u00a0/g, ' '); }
  function without(el, sel) { // הטקסט של הרכיב, בלי חלק ממנו
    var copy = el.cloneNode(true);
    Array.prototype.forEach.call(copy.querySelectorAll(sel), function (x) { x.replaceWith(' '); });
    return text(copy);
  }
  function read() {
    var body = document.querySelector('.song-page .song-body'), out = make('div', 'sg-song');
    if (!body || !body.querySelector('.ln')) return null;
    var all = text(body), rtl = (all.match(/[\u05d0-\u05ea]/g) || []).length > (all.match(/[a-z]/g) || []).length * 0.5;
    out.dir = rtl ? 'rtl' : 'ltr';
    var wasEmpty = true;
    Array.prototype.forEach.call(body.querySelectorAll('.ln'), function (ln) {
      var head = ln.querySelector('.section'), el, words;
      var again = head && head.classList.contains('repeat-head'); // פזמון חוזר: השורות שלו, אם הוא פתוח, נמצאות בתוך אותה שורה ונקראות בנפרד
      words = again ? without(head, '.repeat-tag').trim() + (ln.querySelector('.repeat-body .ln') ? '' : ' (חזרה)') : text(ln);
      if (!words.trim()) { if (!wasEmpty) out.append(make('div', 'sg-e')); wasEmpty = true; return; }
      wasEmpty = false;
      if (head) {
        el = make('div', 'sg-h' + (/פזמון|chorus|refrain/i.test(words) ? ' sg-ch' : ''), words.trim());
      } else if (ln.querySelector('.lyrics.with-chords')) {
        el = make('div', 'sg-l');
        Array.prototype.forEach.call(ln.querySelectorAll('.seg'), function (seg) {
          var s = make('span', 'sg-s'), c = seg.querySelector('.chord'), w = seg.querySelector('.words'), rest = '';
          if (w) rest = text(w);
          else Array.prototype.forEach.call(seg.childNodes, function (n) { if (n.nodeType === 3) rest += n.data; });
          s.append(make('span', 'sg-c', c ? text(c).trim() : ''), make('span', '', rest || ' '));
          el.append(s);
        });
      } else if (ln.querySelector('.chord')) { // שורת אקורדים בלי מילים
        el = make('div', 'sg-t sg-c', Array.prototype.map.call(ln.querySelectorAll('.chord'), function (c) { return text(c).trim(); }).join('  '));
        // סימנים כמו x2 לא נמצאים בתוך אקורד, ואסור לאבד אותם
        var extra = without(ln, '.chord').replace(/\s+/g, ' ').trim();
        if (extra) el.textContent += '  ' + extra;
      } else el = make('div', ln.querySelector('.tab-row') ? 'sg-t sg-r' : 'sg-t', words);
      out.append(el);
    });
    return out;
  }

  // ---------- התאמת הגודל ----------
  var page, nameEl, infoEl, box, song, modeBtns, sizeBox, speedBox, playBtn, pagesBox, pageText, prevBtn, nextBtn, wait, foot, tools;
  var at = 0, pages = 1, running = 0, last = 0, rest = 0, opened = false, timer = 0, lost = 0, lock = null;

  // רוחב השורות בגופן של 100px. שורה חריגה אחת לא מקטינה את כל השיר: היא נשברת לשתיים.
  function naturalWidth() {
    song.style.cssText = 'font-family:' + family(view.font) + ';font-size:100px;position:absolute;width:max-content;height:auto;columns:auto;visibility:hidden';
    var w = [];
    Array.prototype.forEach.call(song.children, function (el) {
      if (el.className === 'sg-e') return;
      var x = 0;
      if (el.className === 'sg-l') Array.prototype.forEach.call(el.children, function (s) { x += s.offsetWidth; });
      else { el.style.width = 'max-content'; x = el.offsetWidth; el.style.width = ''; }
      w.push(x);
    });
    song.style.cssText = 'font-family:' + family(view.font);
    w.sort(function (a, b) { return a - b; });
    return (w[Math.floor((w.length - 1) * 0.94)] || 100) / 100;
  }
  function tooWide() { return song.scrollWidth > song.clientWidth + 2; }
  function layout(cols, size) {
    song.style.columnCount = cols;
    song.style.fontSize = size + 'px';
  }
  function fit() {
    if (!song || !box.clientHeight) return;
    var W = box.clientWidth, em = naturalWidth(), least = tv ? 12 : phone ? 13 : 14; // בסלון המסך גדול, ועדיף שכל השיר יהיה בדף אחד
    at = 0;
    song.style.transform = '';
    if (view.mode === 'scroll') {
      song.style.fontSize = Math.max(least, Math.min(38, Math.min(W, 900) / em) * view.size) + 'px';
      pages = 1;
      return paint();
    }
    var best = { size: 0, cols: 1 };
    for (var c = 1; c <= MAX_COLS; c++) {
      var lo = 6, hi = Math.min(60, (W - GAP * (c - 1)) / c / em);
      if (hi <= best.size) continue;
      layout(c, hi);
      if (tooWide()) {
        for (var i = 0; i < 7; i++) {
          var mid = (lo + hi) / 2;
          layout(c, mid);
          if (tooWide()) hi = mid; else lo = mid;
        }
        hi = lo;
      }
      if (hi > best.size + 0.3) best = { size: hi, cols: c };
    }
    var size = best.size * view.size, cols = best.cols;
    if (size < least || size > best.size * 1.01) { // קטן מדי לקריאה, או שהנגן הגדיל: השיר ממשיך לדף נוסף
      size = Math.max(size, least);
      var put = function (x) {
        for (cols = MAX_COLS; cols > 1 && x * em > (W - GAP * (cols - 1)) / cols * 1.02;) cols--;
        layout(cols, x);
        return tooWide() ? Math.ceil((song.scrollWidth - 2) / (W + GAP)) : 1;
      };
      pages = put(size);
      // אם כבר יש כמה דפים, מגדילים עד שהם מתמלאים
      if (view.size === 1) { while (size < 24 && put(size + 0.5) <= pages) size += 0.5; }
      pages = put(size);
    } else {
      layout(cols, size);
      pages = tooWide() ? Math.ceil((song.scrollWidth - 2) / (W + GAP)) : 1;
    }
    paint();
  }

  // ---------- מה שכתוב על המסך ----------
  function playlist() {
    var p = window.__playing, lists;
    if (!p) return null;
    try { lists = JSON.parse(localStorage.getItem('playlists')) || []; } catch (e) { return null; }
    var l = lists.filter(function (x) { return x.id === p.id; })[0];
    return l && l.songs && l.songs.length > 1 ? { songs: l.songs, at: p.index } : null;
  }
  function siteButton(re) {
    return Array.prototype.filter.call(document.querySelectorAll('.pl-bar button:not(.pl-bar-mid)'), function (b) { return re.test(b.textContent); })[0];
  }
  function paint() {
    var titles = document.querySelector('.song-page .song-titles'), list = playlist(), scroll = view.mode === 'scroll';
    if (titles && titles.children[0]) nameEl.textContent = text(titles.children[0]);
    var artist = titles && titles.children[1] && !titles.children[1].classList.contains('nt-song') ? text(titles.children[1]) : '';
    infoEl.textContent = [artist, list && 'שיר ' + (list.at + 1) + ' מתוך ' + list.songs.length, readyText()].filter(Boolean).join(' · ');
    modeBtns.forEach(function (b) { b.classList.toggle('sg-on', b.mode === view.mode); b.setAttribute('aria-pressed', b.mode === view.mode); });
    box.classList.toggle('sg-scroll', scroll);
    box.classList.toggle('sg-page', !scroll);
    speedBox.hidden = !scroll;
    playBtn.textContent = running ? '❚❚ עצור' : '▶ גלול';
    pagesBox.hidden = scroll || pages < 2;
    pageText.textContent = 'דף ' + (at + 1) + ' מתוך ' + pages;
    pagesBox.firstChild.disabled = at === 0;
    pagesBox.lastChild.disabled = at >= pages - 1;
    var prev = siteButton(/הקודם/), next = siteButton(/הבא/);
    foot.hidden = !list || (!prev && !next);
    if (list) {
      prevBtn.disabled = !prev || prev.disabled;
      nextBtn.disabled = !next || next.disabled;
      var after = list.songs[list.at + 1];
      nextBtn.textContent = after ? 'הבא:' : 'זה השיר האחרון';
      if (after) { var n = make('b', '', after.title); n.dir = 'auto'; nextBtn.append(n, arrow('M15 5l-7 7 7 7')); }
    }
  }
  // ---------- השירים הבאים מוכנים מראש ----------
  // בהופעה מכינים את 5 הבאים, ובנגינה רגילה מפלייליסט רק את הבא. הכול בזיכרון בלבד (lib/fast.js).
  function following(many) {
    var list = playlist(), out = [];
    if (!list) return out;
    for (var i = list.at + 1; i < list.songs.length && out.length < many; i++) {
      out.push((window.__songVersion && window.__songVersion(window.__playing.id, i)) || list.songs[i].url);
    }
    return out;
  }
  var readyFor = '', readyTimer = 0;
  function prepare() {
    var fast = window.__fast, next = fast ? following(opened ? 5 : 1) : [], key = opened + next.join();
    if (!next.length || key === readyFor) return;
    readyFor = key;
    clearTimeout(readyTimer);
    readyTimer = setTimeout(function () { fast.prepare(next, function () { if (opened) paint(); }); }, 2500); // קודם השיר הנוכחי
  }
  function readyText() {
    if (!window.__fast) return '';
    var next = following(5), n = window.__fast.ready(next);
    if (navigator.onLine === false) return n ? '⚠ אין אינטרנט. ' + (n === 1 ? 'השיר הבא מוכן' : n + ' השירים הבאים מוכנים') : '⚠ אין אינטרנט';
    return next.length && n === next.length ? '✓ הבאים מוכנים' : '';
  }
  ['online', 'offline'].forEach(function (type) {
    window.addEventListener(type, function () { readyFor = ''; if (opened) { paint(); prepare(); } });
  });
  // רענון או סגירה בטעות באמצע הופעה: הדפדפן שואל קודם
  window.addEventListener('beforeunload', function (e) { if (opened && !window.ChordsTvApp) { e.preventDefault(); e.returnValue = ''; } });

  function turn(d) {
    at = Math.max(0, Math.min(pages - 1, at + d));
    var way = song.dir === 'rtl' ? 1 : -1;
    song.style.transform = at ? 'translateX(' + way * at * (box.clientWidth + GAP) + 'px)' : '';
    var had = document.activeElement;
    paint();
    if (had && had.disabled) (d > 0 ? pagesBox.firstChild : pagesBox.lastChild).focus({ preventScroll: true });
  }

  // ---------- גלילה ----------
  function step(now) {
    if (!running) return;
    var size = parseFloat(song.style.fontSize) || 24;
    rest += Math.min(100, now - last) / 1000 * size * 0.55 * view.speed;
    last = now;
    if (rest >= 1) { box.scrollTop += Math.floor(rest); rest -= Math.floor(rest); }
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 1) return play(false);
    running = requestAnimationFrame(step);
  }
  function play(on) {
    cancelAnimationFrame(running);
    running = 0;
    if (on) { last = performance.now(); rest = 0; running = requestAnimationFrame(step); }
    paint();
  }

  // ---------- בחירת גופן ----------
  var fontPage, fontBtn;
  function useFont() {
    if (song) song.style.fontFamily = family(view.font);
    page.classList.toggle('sg-thin', !view.bold);
    if (!document.fonts || !document.fonts.load || !view.font) return fit();
    fit();
    var name = '20px "Stage ' + view.font + '"';
    Promise.all([document.fonts.load('600 ' + name, 'א'), document.fonts.load('800 ' + name, 'A')]).then(function () { if (opened) fit(); }, function () { /* לא נטען: נשארים עם הגופן של המכשיר */ });
  }
  function fonts() {
    if (!fontPage) {
      fontPage = make('div', 'sg-fonts');
      var head = make('div', 'sg-top'), list = make('div'), thick = make('div', 'sg-tools'), picks = [], weights = [];
      var show = function () {
        picks.forEach(function (b) { b.classList.toggle('sg-on', b.font === view.font); b.setAttribute('aria-pressed', b.font === view.font); });
        weights.forEach(function (b) { b.classList.toggle('sg-on', b.bold === view.bold); b.setAttribute('aria-pressed', b.bold === view.bold); });
        list.style.fontWeight = view.bold ? 650 : 450;
      };
      head.append(make('h2', '', 'בחירת גופן'), button('✕', 'סגור בחירת גופן', function () { fontPage.hidden = true; useFont(); fontBtn.focus({ preventScroll: true }); }, 'sg-x'));
      FONTS.forEach(function (f) {
        var b = button('', f[1], function () { view.font = f[0]; keep(); show(); }, 'sg-font'), t = make('span', '', f[1]), ex = make('em'), chord = make('i', '', 'Am7');
        if (f[2]) t.append(make('small', '', f[2]));
        chord.dir = 'ltr';
        ex.append('שיר לדוגמה ', chord);
        ex.style.fontFamily = family(f[0]);
        ex.style.fontWeight = 'inherit';
        b.style.fontWeight = 'inherit';
        b.append(t, ex);
        b.font = f[0];
        picks.push(b);
        list.append(b);
      });
      [[true, 'מודגש'], [false, 'רגיל']].forEach(function (w) {
        var b = button(w[1], '', function () { view.bold = w[0]; keep(); show(); });
        b.bold = w[0];
        weights.push(b);
        thick.append(b);
      });
      fontPage.append(head, thick, list);
      fontPage.show = show;
      page.append(fontPage);
    }
    play(false);
    fontPage.hidden = false;
    fontPage.show();
    var on = fontPage.querySelector('.sg-font.sg-on');
    if (on) on.focus({ preventScroll: true });
  }

  // ---------- פתיחה, סגירה ומעבר שיר ----------
  function refresh() { // השיר התחלף, או שהסולם השתנה
    if (!opened) return;
    var fresh = read();
    clearTimeout(lost);
    if (fresh && leaving && shown() === leaving && Date.now() - leftAt < 15000) { wait.hidden = false; if (song) song.style.visibility = 'hidden'; return; }
    leaving = '';
    if (song) song.style.visibility = '';
    if (!fresh) { // השיר הבא נטען. אם הוא לא מגיע, חוזרים לאתר שמסביר מה קרה
      wait.hidden = false;
      if (song) song.style.visibility = 'hidden';
      lost = setTimeout(function () { if (opened && !read()) close(); }, 15000);
      return;
    }
    wait.hidden = true;
    window.ytParts.setBehind(true); // הודעת "האתר עמוס" (busy.js) שנסגרה החזירה את הסימון לדף שמאחור
    if (song && song.dir === fresh.dir && song.innerHTML === fresh.innerHTML) return paint();
    play(false);
    if (song) song.remove();
    song = fresh;
    box.append(song);
    box.scrollTop = 0;
    fit();
    prepare();
  }
  function soon() { clearTimeout(timer); timer = setTimeout(refresh, 120); }
  function awake() {
    if (opened && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (l) { if (opened) lock = l; else l.release(); }, function () { /* לא נתמך */ });
  }
  function button(t, label, onClick, cls) {
    var b = make('button', cls || '', t);
    if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }
  function size(d) { view.size = Math.max(0.6, Math.min(2.5, Math.round((view.size + d) * 100) / 100)); keep(); fit(); }
  function speed(d) { view.speed = Math.max(0.2, Math.min(4, Math.round((view.speed + d) * 10) / 10)); keep(); paint(); }
  function build() {
    page = make('div', 'sg');
    page.setAttribute('role', 'dialog');
    page.setAttribute('aria-label', 'מצב הופעה');
    var top = make('div', 'sg-top'), name = make('div', 'sg-name');
    nameEl = make('b');
    nameEl.dir = 'auto';
    nameEl.style.textAlign = 'right';
    infoEl = make('span');
    name.append(nameEl, infoEl);
    tools = make('div', 'sg-tools');
    modeBtns = [['page', 'כל השיר'], ['scroll', 'גלילה']].map(function (m) {
      var b = button(m[1], '', function () { play(false); view.mode = m[0]; view.size = 1; keep(); paint(); box.scrollTop = 0; fit(); });
      b.mode = m[0];
      return b;
    });
    sizeBox = make('div', 'sg-size');
    sizeBox.append(button('A−', 'הקטן אותיות', function () { size(-0.1); }), button('A+', 'הגדל אותיות', function () { size(0.1); }));
    speedBox = make('div', 'sg-speed');
    playBtn = button('', '', function () { play(!running); });
    speedBox.append(playBtn, button('לאט', 'גלילה לאט יותר', function () { speed(-0.2); }), button('מהר', 'גלילה מהר יותר', function () { speed(0.2); }));
    pagesBox = make('div', 'sg-pages');
    pageText = make('span');
    pagesBox.append(button('הדף הקודם', '', function () { turn(-1); }), pageText, button('הדף הבא', '', function () { turn(1); }));
    fontBtn = button('גופן', 'בחירת גופן', fonts, 'sg-pick');
    tools.append(modeBtns[0], modeBtns[1], sizeBox, fontBtn, speedBox, pagesBox);
    top.append(name, button('✕', 'סגור מצב הופעה', close, 'sg-x'));
    box = make('div', 'sg-box sg-page');
    wait = make('div', 'sg-wait', 'פותח את השיר…');
    wait.hidden = true;
    box.append(wait);
    foot = make('div', 'sg-foot');
    prevBtn = button('', 'השיר הקודם', function () { go(/הקודם/); });
    prevBtn.append(arrow('M9 5l7 7-7 7'), 'הקודם');
    nextBtn = button('', '', function () { go(/הבא/); }, 'sg-next');
    foot.append(prevBtn, nextBtn);
    page.append(top, tools, box, foot);
    document.body.append(page);
    place();
  }
  // השיר הישן נשאר במסך של האתר עד שהחדש נטען, ולכן מחכים עד שהתוכן מתחלף
  var leaving = '', leftAt = 0;
  function shown() { var t = document.querySelector('.song-page .song-titles'), b = document.querySelector('.song-page .song-body'); return (t ? text(t) : '') + '|' + (b ? text(b).slice(0, 400) : ''); }
  function arrow(d) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', d);
    svg.append(p);
    return svg;
  }
  function go(re) {
    var b = siteButton(re);
    if (!b || b.disabled) return;
    play(false);
    leaving = shown();
    leftAt = Date.now();
    b.click();
    refresh();
    setTimeout(refresh, 15200); // השיר לא הגיע: מפסיקים לחכות
  }
  function place() { // במסך נמוך ורחב הכפתורים ליד שם השיר
    if (!page) return;
    var top = page.firstChild, low = innerHeight <= 600 && innerWidth >= 700;
    if (low && tools.parentNode !== top) top.insertBefore(tools, top.lastChild);
    if (!low && tools.parentNode === top) top.after(tools);
  }
  function open() {
    if (!page) build();
    opened = true;
    page.hidden = false;
    document.documentElement.classList.add('sg-open-now');
    window.ytParts.setBehind(true);
    refresh();
    prepare();
    awake();
    useFont();
    var first = view.mode === 'scroll' ? playBtn : !foot.hidden && !nextBtn.disabled ? nextBtn : modeBtns[0];
    first.focus({ preventScroll: true });
    setTimeout(function () { if (opened && !page.contains(document.activeElement)) first.focus({ preventScroll: true }); }, 300);
  }
  function close() {
    opened = false;
    leaving = '';
    play(false);
    clearTimeout(lost);
    if (lock) { lock.release(); lock = null; }
    page.hidden = true;
    if (fontPage) fontPage.hidden = true;
    document.documentElement.classList.remove('sg-open-now');
    window.ytParts.setBehind(false);
    var focus = function () { var b = document.querySelector('.pill.sg-open'); if (b && page.hidden) b.focus({ preventScroll: true }); };
    focus();
    setTimeout(focus, 250);
  }
  // home.js מבקש לפתוח את השיר הבא שייטען ישר במצב הופעה
  var wanted = 0;
  window.__stage = { open: open, whenReady: function () { wanted = Date.now(); } };

  function look() {
    if (document.querySelector('.song-page .song-body .ln')) prepare();
    var row = document.querySelector('.song-page .pills-top');
    if (row && !row.querySelector('.sg-open')) row.prepend(button('🎤 מצב הופעה', '', open, 'pill sg-open'));
    if (wanted && Date.now() - wanted > 15000) wanted = 0;
    if (wanted && document.querySelector('.song-page .song-body .ln')) { wanted = 0; open(); }
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(function (list) {
    look();
    if (opened && list.some(function (m) { return !page.contains(m.target); })) soon();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  window.addEventListener('resize', function () { if (opened) { place(); clearTimeout(timer); timer = setTimeout(fit, 150); } });
  document.addEventListener('visibilitychange', awake);
  look();
})();
