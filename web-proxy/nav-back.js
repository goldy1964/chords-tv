// ניווט חכם: כל דף זוכר את השורה האחרונה שנלחצה ואת מקום הגלילה, וכשחוזרים אליו הוא נראה כמו שעזבו אותו.
//  * "חזור" בשלט (tv.js) היה קופץ מכל מסך עד מסך הבית. כאן הוא הולך צעד אחד: שיר ← הפלייליסט ← הפלייליסטים ← הבית.
//  * בדפדפן רגיל "אחורה" היה יוצא מהאתר. כאן הוא עושה את אותם צעדים.
// הזיכרון הוא של הדף הפתוח בלבד, ומתאפס כשסוגרים את האתר. האתר מצייר מסכים מחדש בכל מעבר, לכן מזהים שורה לפי תוכנה.
(function () {
  var ROWS = '.pl-songs>li,.pl-view .results>li,.results-wrap .group-card';
  var saved = {}; // לכל מסך: y הגלילה, row השורה, top המקום שלה על המסך, open שורות שהגרסאות שלהן פתוחות
  var now = 'home', play = null, back = false, quiet = false, guard = null, hadResults = false, wasFailed = false;
  function q(s) { return document.querySelector(s); }
  function all(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function remote() { return document.documentElement.classList.contains('tv-keys'); }
  function screenNow() {
    if (q('.song-page')) return 'song';
    var v = q('.pl-view');
    return v ? (v.dataset.id ? 'pl:' + v.dataset.id : 'lists') : q('.results-wrap') ? 'results' : 'home';
  }
  // כפתור הסגירה של חלון או תפריט שפתוח מעל המסך (אותו זיהוי כמו ב-tv.js)
  function closer() {
    return all('button').filter(function (b) {
      if (!/^[✕×]$/.test(b.textContent.trim()) && !/סגור/.test(b.getAttribute('aria-label') || '')) return false;
      var r = b.getBoundingClientRect(), hit = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && b.contains(hit);
    })[0];
  }

  // ---------- לזכור ----------
  function buttons(li) { return all('button', li); }
  function name(li) {
    var card = li.querySelector('.pl-card'), t = li.querySelector('.r-title'), a = li.querySelector('.r-artist');
    return card ? card.dataset.id : (t ? t.textContent : '') + '|' + (a ? a.textContent : '');
  }
  function note(el) {
    var old = saved[now] || {}, li = el && el.closest && el.closest(ROWS);
    var s = saved[now] = { y: scrollY, row: old.row, top: null, open: all('.group-card.open').map(name) };
    if (!li) return;
    s.row = { name: name(li), at: all(ROWS).indexOf(li), btn: buttons(li).indexOf(el.closest('button')) };
    s.top = li.getBoundingClientRect().top;
  }
  function find(row) { // אותו שיר יכול להופיע פעמיים ברשימה: לוקחים את הקרוב למקום שבו היה
    var list = all(ROWS), best = null;
    if (!row) return null;
    if (row.name === undefined) return list[row.at] || null;
    list.forEach(function (li, i) {
      if (name(li) === row.name && (!best || Math.abs(i - row.at) < Math.abs(list.indexOf(best) - row.at))) best = li;
    });
    return best;
  }

  // ---------- להחזיר ----------
  // במשך כמה רגעים אחרי המעבר, כי שורות נוספות נכנסות לדף באיחור, וקוד השלט מזיז את הסימון. כל נגיעה של המשתמש מפסיקה.
  function restore(isBack) {
    var s = saved[now];
    stop();
    if (!s) { scrollTo(0, 0); if (!isBack) return; }
    guard = { key: now, s: s || { y: 0, open: [] }, pick: isBack || now !== 'results', back: isBack, until: Date.now() + 2700 };
    guard.timer = setInterval(apply, 80);
    apply();
  }
  function stop() {
    if (guard) clearInterval(guard.timer);
    guard = null;
  }
  function apply() {
    var g = guard, s = g && g.s;
    if (!g) return;
    if (screenNow() !== g.key) return stop();
    if (closer()) { g.until = Date.now() + 2700; return; } // הודעה פתוחה מעל הדף: ממתינים שתיסגר
    if (Date.now() > g.until) return stop();
    if (s.open.length && !g.opened) {
      g.opened = quiet = true;
      all('.group-card:not(.open)').forEach(function (li) {
        var b = li.querySelector('.g-versions');
        if (b && s.open.indexOf(name(li)) >= 0) b.click();
      });
      quiet = false;
    }
    var li = find(s.row), y = s.y, max = document.documentElement.scrollHeight - innerHeight, bar = q('.topbar');
    if (!li && g.back && remote()) li = all(ROWS).filter(function (x) { return x.getBoundingClientRect().top > 60; })[0];
    if (li) {
      var r = li.getBoundingClientRect(), top = r.top + scrollY;
      if (s.top !== null && s.top !== undefined) y = top - s.top;
      // השורה מחוץ למסך (למשל התקדמנו כמה שירים בזמן הנגינה): מביאים אותה לאמצע
      if ((remote() || g.moved || s.top !== null) && (top < y + (bar ? bar.offsetHeight : 0) || top + r.height > y + innerHeight)) y = top - (innerHeight - r.height) / 2;
    }
    y = Math.max(0, Math.min(max, y));
    if (Math.abs(scrollY - y) > 1) scrollTo({ top: y, behavior: 'instant' });
    if (!li || !g.pick) return;
    if (!remote()) return mark(li);
    var row = s.row || {}, el = buttons(li)[row.btn] || li.querySelector('.pl-song,.pl-card,.g-main');
    g.el = el;
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }
  var marked = null;
  function mark(li) { // בלי שלט אין "סימון", לכן מסגרת עדינה מראה לכמה שניות איפה היינו
    if (marked === li) return li.classList.add('nb-last'); // פתיחת הגרסאות מציירת את השורה מחדש, בלי המסגרת
    unmark();
    marked = li;
    li.classList.add('nb-last');
    setTimeout(function () { if (marked === li) unmark(); }, 4000);
  }
  function unmark() {
    if (marked) marked.classList.remove('nb-last');
    marked = null;
  }

  // ---------- מעבר בין מסכים ----------
  function changed() {
    var to = screenNow(), from = now;
    if (to === 'song') play = window.__playing ? { id: window.__playing.id, index: window.__playing.index } : null;
    if (to === 'results') hadResults = true;
    if (q('.home-hello')) hadResults = false;
    var failed = !!q('.bt:not([hidden]) .by-again'); // שיר שלא נפתח (busy.js): כשההודעה נסגרת, חוזרים לשורה שלו
    if (failed && !wasFailed && to === from && to !== 'song') restore(true);
    wasFailed = failed;
    if (to === from) return;
    now = to;
    var isBack = back, s;
    back = false;
    if (from === 'song' && play && to === 'pl:' + play.id) { // חוזרים לשיר שניגנו אחרון, גם אם עברו אליו עם "הבא"
      s = saved[to] = saved[to] || { y: 0, open: [] };
      if (!s.row || s.row.at !== play.index) { s.row = { at: play.index, btn: -1 }; s.top = null; var moved = true; }
      isBack = true;
    }
    if (to === 'lists' && from.indexOf('pl:') === 0) {
      s = saved.lists = saved.lists || { y: 0, open: [] };
      if (!s.row || s.row.name !== from.slice(3)) { s.row = { name: from.slice(3), at: 0, btn: 0 }; s.top = null; moved = true; }
    }
    if (to === 'song') stop(); else restore(isBack);
    if (guard && moved) { guard.moved = true; apply(); }
    deeper();
  }
  // צעד אחד אחורה, עם הכפתורים של האתר עצמו
  function step() {
    var b = now === 'song' ? q('.song-header .icon-btn') : now.indexOf('pl:') === 0 ? q('.pl-head .icon-btn') : now === 'home' ? null : q('.brand');
    if (!b) return false;
    quiet = back = true;
    b.click();
    quiet = false;
    setTimeout(function () { back = false; }, 500);
    return true;
  }

  var catching = false, caught = false;
  window.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) return;
    if (catching && t.closest('.brand')) { // "חזור" בשלט מבקש לקפוץ למסך הבית
      e.preventDefault();
      e.stopImmediatePropagation();
      caught = true;
      return note(document.activeElement);
    }
    if (quiet || guard && closer()) return; // לחיצה בתוך הודעה שמעל הדף
    stop();
    unmark();
    back = !!t.closest('.song-header .icon-btn,.pl-bar-mid,.pl-head .icon-btn');
    if (now !== 'song') note(t);
  }, true);
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function () { if (guard && !closer()) stop(); }, { capture: true, passive: true });
  });
  // חץ למעלה בשלט: tv.js בוחר את מה שנמצא בקו ישר למעלה. הכותרת והחץ "חזרה" עומדים בצד ימין, ולכן הוא דילג עליהם
  // ישר לחיפוש. מי שיוצא מהדף למעלה עוצר קודם בכותרת, ורק בלחיצה הבאה ממשיך לבר העליון.
  var head = null;
  window.addEventListener('keydown', function (e) {
    var a = document.activeElement, view = e.key === 'ArrowUp' && a.closest && a.closest('.pl-view,.song-page');
    head = view && view.querySelector('.pl-head,.song-header');
    if (head && head.contains(a)) head = null;
    setTimeout(function () { head = null; }, 0);
  }, true);
  window.addEventListener('focusin', function (e) {
    if (!head || !e.target.closest('.topbar,.menu-btn')) return;
    var title = head.querySelector('.pl-title[tabindex="0"]') || head.querySelector('.icon-btn');
    head = null;
    if (!title) return;
    e.stopImmediatePropagation();
    title.focus({ preventScroll: true });
  }, true);
  window.addEventListener('focusin', function (e) { // האתר וקוד השלט מעבירים את הסימון לתיבת החיפוש או לראש הדף
    var g = guard, t = e.target;
    if (!g || !g.pick || t === g.el || closer()) return;
    if (g.el && g.el.isConnected) { e.stopImmediatePropagation(); g.el.focus({ preventScroll: true }); }
    else if (g.back && now !== 'home' && !remote() && t.matches('.search-pill input')) { e.stopImmediatePropagation(); t.blur(); } // שלא תיפתח מקלדת
  }, true);
  window.addEventListener('scroll', function () { if (guard) apply(); }, { passive: true });
  document.addEventListener('submit', function (e) { // חיפוש חדש מתחיל מראש הרשימה
    if (e.target.matches('.search-pill')) { delete saved.results; stop(); }
  }, true);

  // tv.js נטען אחרי הדף, ומגדיר את הפעולה של "חזור". עוטפים אותה כשהיא מגיעה.
  var original = window.__chordsTvBack;
  function remoteBack() {
    var done;
    caught = false;
    catching = true;
    try { done = original(); } finally { catching = false; }
    return caught ? step() : done;
  }
  Object.defineProperty(window, '__chordsTvBack', {
    configurable: true,
    get: function () { return original && remoteBack; },
    set: function (f) { original = f; },
  });

  // ---------- "אחורה" של הדפדפן ----------
  // לכל מסך שנכנסים אליו נוסף צעד בהיסטוריה של הדפדפן. באפליקציה אין צורך: שם "חזור" מגיע ל-__chordsTvBack.
  var browser = !window.ChordsTvApp, depth = (history.state && history.state.nb) || 0;
  function level() {
    var more = hadResults ? 1 : 0;
    return now === 'home' ? 0 : now === 'results' ? 1 : now === 'lists' ? 1 + more : now === 'song' ? (play ? 3 : 1) + more : 2 + more;
  }
  function deeper() {
    if (browser) while (depth < level()) history.pushState({ nb: ++depth }, '');
  }
  if (browser) {
    history.scrollRestoration = 'manual';
    window.addEventListener('popstate', function (e) {
      if (!e.state && location.hash) return; // קישור עם קוד (codes.js), לא "אחורה"
      var was = depth, x = closer();
      depth = (e.state && e.state.nb) || 0;
      if (depth > was) return; // "קדימה"
      if (x) { x.click(); deeper(); return; }
      if (depth >= level()) { history.back(); return; } // צעד שכבר נעשה עם כפתור באתר
      note(null);
      step();
      setTimeout(deeper, 100);
    });
  }

  var css = document.createElement('style');
  css.textContent = 'html.tv-keys .pl-title{padding:5px 12px}@keyframes nb-last{0%,70%{box-shadow:0 0 0 3px #ffb340}100%{box-shadow:0 0 0 3px transparent}}.nb-last{border-radius:12px;animation:nb-last 4s ease-out forwards}';
  document.head.appendChild(css);
  new MutationObserver(changed).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-id', 'hidden'] });
  changed();
})();
