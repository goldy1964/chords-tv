/*
 * תמיכה בשלט של טלוויזיה עבור אתר האקורדים.
 * הקובץ הזה "מוזרק" לאתר מתוך אפליקציית האנדרואיד, כך שאין צורך לשנות את האתר עצמו.
 *
 * מה הוא עושה:
 *  1. מסמן במסגרת כתומה בולטת את הכפתור שנבחר כרגע (רק כשמשתמשים בשלט או במקלדת, לא במגע).
 *  2. מאפשר לזוז בין כפתורים בעזרת החיצים, לפי המיקום שלהם על המסך.
 *  3. כשאין כפתור בכיוון החץ (למשל בתוך שיר ארוך) - גולל את הדף.
 *  4. כפתור "חזור" בשלט סוגר תפריט פתוח או חוזר למסך הבית.
 */
(function () {
  if (window.__chordsTv) return;
  window.__chordsTv = true;

  // ---------- 1. עיצוב הסימון ----------
  var style = document.createElement('style');
  style.textContent =
    'html.tv-keys :focus{outline:4px solid #ffb340 !important;outline-offset:-3px !important;' +
    'border-radius:10px;}' +
    'html.tv-keys input:focus{outline-offset:0 !important;}' +
    'html.tv-keys *{scroll-margin-top:90px;scroll-margin-bottom:50px;}' +
    'html.tv-keys .tv-big:focus,html.tv-keys [tabindex="-1"]:focus:not(button):not(a):not(input),html:not(.tv-keys) :focus:not(input){outline:none !important;box-shadow:none !important;}' +
    'html.tv-scrolling .tv-play{font-size:0 !important;}html.tv-scrolling .tv-play::after{content:"❚❚ עצור";font-size:15px;}' +
    'html.tv-editing :focus{outline-color:#4fc3f7 !important;}';
  (document.head || document.documentElement).appendChild(style);

  var root = document.documentElement;
  window.addEventListener('keydown', function () { root.classList.add('tv-keys'); }, true);
  ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) {
    window.addEventListener(t, function () { root.classList.remove('tv-keys'); }, true);
  });

  // ---------- 2. הפיכת כל דבר לחיץ ל"ניתן לבחירה" בשלט ----------
  var NATIVE = 'a[href],button,input,select,textarea,[tabindex]';
  var seen = new WeakSet();

  // האתר בנוי ב-React: לחיצה מוגדרת בתוך "מאפיינים נסתרים" של הרכיב, ולא תמיד יש לו סמן של יד.
  function hasReactClick(el) {
    var keys = Object.keys(el);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k.indexOf('__reactProps$') === 0 || k.indexOf('__reactEventHandlers$') === 0) {
        var p = el[k];
        return !!(p && (p.onClick || p.onMouseDown || p.onPointerDown || p.onTouchStart));
      }
    }
    return false;
  }

  function looksClickable(el) {
    // מיכל גדול (חצי מסך ומעלה) הוא לא "כפתור", גם אם יש עליו לחיצה
    var br = el.getBoundingClientRect();
    if (br.width * br.height > innerWidth * innerHeight * 0.4) return false;
    if (el.getAttribute('role') === 'button' || el.getAttribute('role') === 'link' ||
        el.getAttribute('role') === 'option' || el.getAttribute('role') === 'tab' || el.hasAttribute('onclick')) return true;
    if (hasReactClick(el)) return true;
    var cs = getComputedStyle(el);
    return cs.cursor === 'pointer' && !(el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer');
  }

  function makeClickablesFocusable() {
    if (!document.body) return;
    // סורקים את הדף בלי להיכנס לתוך מילות השיר והאקורדים (אלפי רכיבים) - חוסך עבודה לסטרימר חלש
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        var c = n.classList;
        return c && (c.contains('song-body') || c.contains('tv-debug')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var el;
    while ((el = walker.nextNode())) {
      if (el.getAttribute('data-tv-made')) continue;
      if (el.matches(NATIVE) || el.closest('a[href],button,.song-body')) continue;
      // רכיב שכבר נבדק ולא היה לחיץ - נבדוק שוב רק אם השתנה (React מוסיף לחיצות אחרי הטעינה)
      if (seen.has(el) && !hasReactClick(el)) continue;
      seen.add(el);
      if (looksClickable(el)) {
        el.setAttribute('tabindex', '0');
        el.setAttribute('data-tv-made', '1');
      }
    }
  }
  var pending = null;
  new MutationObserver(function () {
    if (pending) return;
    pending = setTimeout(function () { pending = null; makeClickablesFocusable(); addExitItem(); }, 400);
  }).observe(document.documentElement, { childList: true, subtree: true });
  makeClickablesFocusable();

  // ---------- כפתור "יציאה מהאפליקציה" בתחתית התפריט הצדדי ----------
  function addExitItem() {
    if (!window.ChordsTvApp || !window.ChordsTvApp.exit) return;
    var panel = document.querySelector('.menu-panel');
    if (!panel || panel.querySelector('.tv-exit')) return;
    var items = panel.querySelectorAll('.menu-item');
    var last = items[items.length - 1];
    if (!last) return;
    var b = document.createElement('button');
    b.className = last.className + ' tv-exit';
    b.type = 'button';
    b.textContent = '🚪 יציאה מהאפליקציה';
    b.style.cssText = 'display:block;width:100%;text-align:right;font-weight:bold;';
    b.addEventListener('click', function () { window.ChordsTvApp.exit(); });
    last.parentNode.insertBefore(b, last.nextSibling);
  }
  addExitItem();

  // ---------- 3. ניווט בחיצים לפי מיקום על המסך ----------
  var SELECTOR = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])';

  function isVisible(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    // מחוץ למסך לצדדים (למשל תפריט צדדי סגור שמוסתר מימין) - לא נחשב
    var vl = Math.max(r.left, 0), vr = Math.min(r.right, innerWidth);
    var vt = Math.max(r.top, 0), vb = Math.min(r.bottom, innerHeight);
    var inX = vr - vl;
    if (inX < Math.min(r.width / 2, 60)) return false;
    if (el.closest('[aria-hidden="true"],[inert]')) return false;
    var cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    // מוסתר מאחורי משהו אחר, או לא "מקבל לחיצות" (למשל תפריט סגור)?
    // בודקים את מרכז החלק הגלוי: מה שנמצא שם חייב להיות הכפתור עצמו או חלק ממנו.
    if (vb > vt) {
      var cx = (vl + vr) / 2, cy = (vt + vb) / 2;
      var top = document.elementFromPoint(cx, cy);
      if (!top || (top !== el && !el.contains(top))) return false;
    }
    return true;
  }

  // אקורדים בתוך מילות השיר לא משתתפים בניווט, כדי שהחצים יעברו ישר לכפתורים ולגלילה
  var SKIP = '.chord-tap';
  function candidates() {
    return Array.prototype.filter.call(document.querySelectorAll(SELECTOR), function (el) {
      if (el.matches(SKIP)) return false;
      // רקע כהה שמכסה את כל המסך מאחורי תפריט פתוח - לא כפתור
      var r = el.getBoundingClientRect();
      if (r.width > innerWidth * 0.8 && r.height > innerHeight * 0.8 && el.getAttribute('data-tv-made')) return false;
      // מיכל ענק (למשל כל הדף) הוא לא כפתור - אחרת מופיעה מסגרת צהובה סביב כל המסך
      if (isBig(el)) return false;
      return isVisible(el);
    });
  }

  function isBig(el) {
    var r = el.getBoundingClientRect();
    // גדול = מכסה כמעט חצי מסך, או רחב כמו כל המסך וגבוה (כמו "כל הדף" כשהדף קצר)
    return r.width * r.height > innerWidth * innerHeight * 0.45 ||
      (r.width > innerWidth * 0.9 && r.height > innerHeight * 0.3);
  }

  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  // בחירת הכפתור הבא בכיוון החץ.
  // סבב ראשון "קפדני" (הכפתור כולו בכיוון החץ), ואם אין - סבב "סלחני" לפי מרכז הכפתור.
  // כך גם חץ למטה עובד כשהכפתורים לא מסודרים בדיוק בשורות.
  function pickNext(cur, dir, strictOnly) {
    var cr = cur.getBoundingClientRect(), c = center(cr);
    var list = candidates();
    for (var pass = 0; pass < (strictOnly ? 1 : 2); pass++) {
      var best = null, bestScore = Infinity;
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (el === cur || el.contains(cur) || cur.contains(el)) continue;
        var r = el.getBoundingClientRect(), p = center(r);
        var main, side, overlap;
        if (dir === 'down' || dir === 'up') {
          if (pass === 0) {
            if (dir === 'down' && r.top < cr.bottom - 4) continue;
            if (dir === 'up' && r.bottom > cr.top + 4) continue;
          } else {
            if (dir === 'down' && p.y <= c.y + 4) continue;
            if (dir === 'up' && p.y >= c.y - 4) continue;
          }
          main = dir === 'down' ? r.top - cr.bottom : cr.top - r.bottom;
          overlap = Math.min(r.right, cr.right) - Math.max(r.left, cr.left);
          side = overlap > 0 ? 0 : Math.abs(p.x - c.x);
        } else {
          // ימינה/שמאלה נשארים באותה שורה - לא קופצים לשורה אחרת במסך
          if (Math.abs(p.y - c.y) > Math.max(r.height, cr.height)) continue;
          if (pass === 0) {
            if (dir === 'right' && r.left < cr.right - 4) continue;
            if (dir === 'left' && r.right > cr.left + 4) continue;
          } else {
            if (dir === 'right' && p.x <= c.x + 4) continue;
            if (dir === 'left' && p.x >= c.x - 4) continue;
            // ימינה/שמאלה נשארים באותה שורה - לא קופצים לשורה אחרת במסך
            if (Math.abs(p.y - c.y) > Math.max(r.height, cr.height)) continue;
          }
          main = dir === 'right' ? r.left - cr.right : cr.left - r.right;
          overlap = Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top);
          side = overlap > 0 ? 0 : Math.abs(p.y - c.y);
        }
        var score = Math.max(0, main) + side * 2.5;
        if (score < bestScore) { bestScore = score; best = el; }
      }
      if (best) return best;
    }
    return null;
  }

  function firstOnScreen() {
    var list = candidates().filter(function (el) {
      var r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    list.sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      // מלמעלה למטה, ובאותה שורה - מימין לשמאל (עברית)
      if (Math.abs(ra.top - rb.top) > 24) return ra.top - rb.top;
      return rb.right - ra.right;
    });
    return list[0] || null;
  }

  // זוכרים איפה היה הסימון האחרון, כדי לחזור לסביבה שלו אם הכפתור נעלם
  var lastRect = null;
  document.addEventListener('focusin', function (e) {
    var r = e.target.getBoundingClientRect && e.target.getBoundingClientRect();
    if (r && r.width) lastRect = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, true);
  function nearestTo(pt) {
    var best = null, bd = Infinity;
    candidates().forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var dx = r.left + r.width / 2 - pt.x, dy = r.top + r.height / 2 - pt.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = el; }
    });
    return best;
  }

  function focusEl(el) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
  }

  // תצוגת טורים (2-4): השיר מחולק לעמודים לרוחב, ולכן "גלילה" = מעבר לעמוד הבא / הקודם
  function flipPage(forward) {
    if (!document.querySelector('.song-body.page-view')) return false;
    var label = forward ? 'עמוד הבא' : 'עמוד קודם';
    var b = document.querySelector('button[aria-label="' + label + '"]');
    if (b && !b.disabled) b.click();
    setTimeout(function () {
      var a = document.activeElement;
      if (!a || a === document.body || a.disabled) {
        var other = document.querySelector('button[aria-label="' + (forward ? 'עמוד קודם' : 'עמוד הבא') + '"]');
        var target = (b && !b.disabled) ? b : other;
        if (target && !target.disabled) target.focus({ preventScroll: true });
      }
    }, 150);
    return true;
  }

  function scrollPage(amount) {
    if (flipPage(amount > 0)) return;
    // בזמן גלילה אוטומטית לא קופצים בדף - זה שובר את הגלילה של האתר
    var bar = document.querySelector('.pills-bottom');
    if (tvScroll.on || (bar && /עצור/.test(bar.textContent || ''))) return;
    // גלילת האזור הנגלל הגדול ביותר (לרוב הדף עצמו)
    var target = document.scrollingElement || document.documentElement;
    var el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    while (el && el !== document.body) {
      var cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 10) { target = el; break; }
      el = el.parentElement;
    }
    // גלילה מיידית (בלי אנימציה) - מהירה גם בטלוויזיה איטית, וגם כשמחזיקים את החץ לחוץ
    target.scrollBy({ top: amount, behavior: 'auto' });
  }
  window.__chordsTvScroll = function (pages) { scrollPage(innerHeight * 0.6 * pages); };

  var DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

  // ---------- תפריט או חלון שנפתח: מסמנים את הכפתור הראשון בו ----------
  // לפני הלחיצה זוכרים אילו כפתורים נראים; אחרי הלחיצה, אם הופיעו כמה כפתורים חדשים
  // (למשל תפריט צדדי), מסמנים את העליון מביניהם (ובאותה שורה - הימני, כי עברית).
  function topFirst(a, b) {
    var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    if (Math.abs(ra.top - rb.top) > 12) return ra.top - rb.top;
    return rb.right - ra.right;
  }
  function isCloser(b) {
    var t = (b.textContent || '').trim();
    var l = b.getAttribute('aria-label') || '';
    return t === '✕' || t === '×' || t === 'X' || /סגור|close/i.test(l);
  }
  var opener = null; // הכפתור שפתח את החלון האחרון, כדי לחזור אליו כשהחלון נסגר
  function focusNewPanel() {
    var before = new Set(candidates());
    var from = document.activeElement;
    var fr = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
    var tries = 0;
    (function check() {
      tries++;
      var fresh = candidates().filter(function (el) {
        var r = el.getBoundingClientRect();
        return !before.has(el) && r.bottom > 0 && r.top < innerHeight;
      });
      // הכפתור שלחצנו עליו עדיין גלוי ולא מכוסה (למשל בחירת טורים) - לא מזיזים את הסימון
      var fromStill = from && from !== document.body && document.contains(from) && isVisible(from) && document.activeElement === from;
      // הכפתור צויר מחדש באותו מקום (למשל בחירת טורים) - מסמנים את הכפתור החדש שבאותו מקום
      if (from && !document.contains(from) && fr && fr.width) {
        var same = nearestTo({ x: fr.left + fr.width / 2, y: fr.top + fr.height / 2 });
        if (same) {
          var sr = same.getBoundingClientRect();
          if (Math.abs(sr.left - fr.left) < 12 && Math.abs(sr.top - fr.top) < 12) { focusEl(same); return; }
        }
      }
      if (fresh.length >= 2 && !fromStill) {
        // לא לנחות על כפתור הסגירה (✕) של התפריט
        var real = fresh.filter(function (el) { return !isCloser(el); });
        (real.length ? real : fresh).sort(topFirst);
        focusEl((real.length ? real : fresh)[0]);
        opener = from;
      } else if (tries < 17) { // תפריט נפתח באנימציה, לפעמים לוקח יותר משנייה
        setTimeout(check, 150);
      }
    })();
  }

  // ---------- מצב הקלדה בתיבת טקסט ----------
  // רגיל ("מצב ניווט"): החצים זזים בין כפתורים גם כשהסימון על תיבת החיפוש.
  // אישור (OK) על התיבה = "מצב הקלדה": המקלדת נפתחת והחצים ימינה/שמאלה זזים בתוך הטקסט.
  // חזור / Esc / חץ למעלה-למטה / סיום חיפוש = יציאה ממצב הקלדה.
  var editing = false;
  function isText(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    return /^(text|search|email|url|number|password|tel|)$/.test((el.getAttribute('type') || '').toLowerCase());
  }
  // המקלדת שעל המסך נפתחת רק ב"מצב הקלדה" (אחרי OK), ולא כשהסימון רק עובר על התיבה
  function setEditing(v) {
    editing = v;
    root.classList.toggle('tv-editing', v);
    var a = document.activeElement;
    if (isText(a)) a.removeAttribute('inputmode');
    try { if (window.ChordsTvApp) window.ChordsTvApp.setEditing(v); } catch (err) { }
  }
  window.__chordsTvIsEditing = function () { return editing; };
  window.__chordsTvMarkEditing = function () { editing = true; root.classList.add('tv-editing'); };
  window.__chordsTvStartEdit = function () { if (isText(document.activeElement)) setEditing(true); };
  // מודיעים לאפליקציה מתי הסימון על תיבת טקסט, כדי שתעביר אלינו את החצים למעלה/למטה
  var lastOkAt = 0;
  function reportTextFocus() {
    var a = document.activeElement;
    try { if (window.ChordsTvApp) window.ChordsTvApp.setTextFocus(isText(a)); } catch (err) { }
    // לחצו OK על כפתור שמעביר לתיבת החיפוש (למשל "חיפוש" בתפריט הצדדי) - פותחים מיד את המקלדת
    if (isText(a) && !editing && Date.now() - lastOkAt < 1500) setEditing(true);
  }
  document.addEventListener('focusin', reportTextFocus, true);
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || !el.getBoundingClientRect || isText(el) || !isBig(el)) return;
    // רכיב שמכסה חצי מסך ומעלה (למשל כל הדף) לא מקבל סימון - גם לפני הלחיצה הראשונה בשלט
    el.classList.add('tv-big');
    setTimeout(function () {
      if (document.activeElement !== el) return;
      var f = root.classList.contains('tv-keys') ? firstOnScreen() : null;
      if (f && f !== el) f.focus({ preventScroll: true }); else el.blur();
    }, 0);
  }, true);
  document.addEventListener('focusout', function () { setTimeout(reportTextFocus, 0); }, true);
  reportTextFocus();
  // ---------- הכניסה הראשית מהאפליקציה ----------
  // האפליקציה תופסת כל חץ ו-OK בשלט ושולחת לכאן: 'ArrowUp' / 'ArrowDown' / 'ArrowLeft' / 'ArrowRight' / 'Enter'
  var lastErr = '';
  window.addEventListener('error', function (e) {
    lastErr = (e && e.message) || String(e);
    autoLog('ERR ' + String(lastErr).slice(0, 200));
  }, true);
  function screenName() {
    return document.querySelector('.song-page') ? 'song' : document.querySelector('.results-wrap') ? 'results' :
      document.querySelector('.pl-view') ? 'playlists' : 'home';
  }
  function focusName() {
    var a = document.activeElement;
    if (!a || a === document.body) return 'none';
    return a.tagName.toLowerCase() + ' "' + ((a.getAttribute('aria-label') || a.textContent || '') + '').trim().slice(0, 18) + '"';
  }
  // key = המקש, wait = כמה זמן (באלפיות שנייה) הלחיצה חיכתה באפליקציה לפני שהגיעה לכאן
  function dropBigFocus() {
    var a = document.activeElement;
    if (a && a !== document.body && a.getBoundingClientRect && !isText(a) && isBig(a)) { a.classList.add('tv-big'); a.blur(); }
  }
  dropBigFocus();
  // פס הגלילה התחתון: ימינה/שמאלה בקצה הפס ממשיכים מהצד השני (לא "נתקעים")
  function barWrap(key) {
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
    var a = document.activeElement, bar = a && a.closest && a.closest('.pills-bottom');
    if (!bar) return false;
    var btns = [].slice.call(bar.querySelectorAll('button')).filter(isVisible);
    if (btns.length < 2) return false;
    btns.sort(function (x, y) { return x.getBoundingClientRect().left - y.getBoundingClientRect().left; });
    var i = btns.indexOf(a);
    if (i < 0) return false;
    var n = key === 'ArrowLeft' ? i - 1 : i + 1;
    if (n < 0) n = btns.length - 1;
    if (n >= btns.length) n = 0;
    btns[n].focus({ preventScroll: true });
    return true;
  }
  window.__chordsTvNav = function (key, wait) {
    dropBigFocus();
    root.classList.add('tv-keys');
    var t0 = performance.now(), before = document.activeElement, y0 = scrollY;
    try {
      if (key === 'Enter') pressOk();
      else {
        if (editing) setEditing(false);
        if (!barWrap(key)) window.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true, cancelable: true }));
      }
    } catch (err) { lastErr = String(err && err.message || err); autoLog('ERR ' + lastErr.slice(0, 200)); }
    showDebug(key);
    // רישום אוטומטי (קל): כמה זמן עבר עד שהמסך התעדכן, ואם הסימון זז
    requestAnimationFrame(function () {
      var ms = Math.round(performance.now() - t0 + (wait || 0));
      var sc = screenName();
      autoLog('KEY ' + key + ' screen=' + sc + ' ms=' + ms + ' wait=' + (wait || 0) + ' focus=' + focusName());
      if (ms > 500) autoLog('SLOW ' + ms + ' ' + key + ' on ' + sc);
      if (key !== 'Enter' && document.activeElement === before && Math.abs(scrollY - y0) < 2 &&
          !document.querySelector('.page-view')) autoLog('STUCK ' + key + ' screen=' + sc);
    });
  };

  // OK בשלט: לחיצה אחת על הכפתור המסומן
  function pressOk() {
    var a = document.activeElement;
    var ok = a && a !== document.body && a.matches && a.matches(SELECTOR) && isVisible(a) && !isBig(a);
    if (!ok) { var f = (lastRect && nearestTo(lastRect)) || firstOnScreen(); if (f) focusEl(f); return; }
    if (isText(a)) { if (!editing) setEditing(true); return; }
    if (a.tagName === 'SELECT') return;
    lastOkAt = Date.now();
    // בתוך מסך השיר (טורים, טרנספוז, גופן, גלילה) לא נפתחים תפריטים - מדלגים על החיפוש
    // אחרי תפריט חדש, שמכביד על הטלוויזיה בזמן שהאתר מצייר מחדש את השיר
    var inSong = a.closest && a.closest('.song-page') &&
      !/▾|פלייליסט/.test(a.textContent || '');
    if (!inSong) focusNewPanel();
    var r = a.getBoundingClientRect();
    if (window.ChordsTvApp && a === playButton() && !document.querySelector('.page-view') &&
        !/עצור/.test(a.textContent || '')) {
      // לחיצות מהירות מדי לא מדליקות ומכבות שוב ושוב
      if (Date.now() - (tvScroll.toggledAt || 0) < 700) return;
      tvScroll.toggledAt = Date.now();
      if (tvScroll.on) stopTvScroll(); else startTvScroll();
      return;
    }
    var lbl0 = (a.getAttribute('aria-label') || a.textContent || '').trim();
    if (lbl0 === 'הקש קצב') { remoteTap(); return; }
    a.click();
    // מהירות הגלילה האוטומטית: באתר כל לחיצה משנה רק 2 פעימות לדקה - לא מורגש.
    // בשלט, לחיצה אחת על "האץ"/"האט" = 5 לחיצות (10 פעימות), כדי שהשינוי ייראה מיד.
    var lbl = (a.getAttribute('aria-label') || a.textContent || '').trim();
    // "חיפוש" בתפריט הצדדי: האתר חוזר למסך הבית אבל לא מעביר לתיבת החיפוש - עושים זאת אנחנו
    if (a.classList && a.classList.contains('menu-item') && /חיפוש/.test(lbl)) {
      setTimeout(function () {
        var inp = [].slice.call(document.querySelectorAll('input')).filter(function (x) { return isText(x) && isVisible(x); })[0];
        if (inp) { inp.focus({ preventScroll: true }); setEditing(true); }
      }, 450);
    }
    if (lbl === 'האץ' || lbl === 'האט') {
      setTimeout(function () { readBpm(); toast(speedText()); }, 250);
    }
    if (lbl === 'האץ' || lbl === 'האט') {
      for (var k = 1; k < 5; k++) setTimeout(function () {
        var same = [].slice.call(document.querySelectorAll('button')).filter(function (b) {
          return (b.getAttribute('aria-label') || b.textContent || '').trim() === lbl;
        })[0];
        if (same) same.click();
      }, k * 25);
    }
    // האתר מצייר את הכפתור מחדש אחרי הלחיצה, והסימון "נופל". מחזירים אותו לאותו כפתור,
    // כדי שהלחיצה הבאה תעבוד מיד (לחיצה אחת = פעולה אחת).
    (inSong ? [0, 200] : [30, 120, 300, 800, 1500]).forEach(function (t) {
      setTimeout(function () {
        var cur = document.activeElement;
        if (cur && cur !== document.body && cur !== document.documentElement && isVisible(cur) && !isBig(cur)) return;
        var best = null;
        var near = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (near && near.closest) best = near.closest(SELECTOR);
        if (!best || !isVisible(best) || isBig(best)) best = nearestTo({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
        if (best) best.focus({ preventScroll: true });
      }, t);
    });
  }

  // מסך אבחון: כפתור 0 בשלט מדליק/מכבה
  var dbg = null, dbgOn = false;
  window.__chordsTvDebug = function () {
    dbgOn = !dbgOn;
    if (!dbg) {
      dbg = document.createElement('div');
      dbg.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;background:rgba(0,0,0,.85);color:#0f0;' +
        'font:14px monospace;padding:8px 10px;border-radius:8px;max-width:60vw;direction:ltr;white-space:pre-wrap;pointer-events:none';
      document.body.appendChild(dbg);
    }
    dbg.style.display = dbgOn ? 'block' : 'none';
    showDebug('-');
    if (dbgOn) logLine('=== debug ON === ' + debugText('-').replace(/\n/g, ' | ') + ' | UA: ' + navigator.userAgent);
    else { logBuf.push('=== debug OFF ==='); flushLog(); }
  };
  // ---------- שליחת האבחון לאתר (במקום לצלם את המסך) ----------
  // כשמסך האבחון דלוק, כל לחיצה נרשמת ונשלחת כל 2 שניות ל-/api/log באתר ב-Vercel.
  // נשלחים רק שמות מקשים, שמות כפתורים, גדלים ושגיאות - בלי מידע אישי.
  // דיווח אוטומטי: תמיד פועל (בלי ללחוץ 0), נאסף בזיכרון ונשלח פעם ב-5 שניות במנה אחת,
  // כדי לא להכביד על סטרימר חלש. אפשר לכבות: localStorage.tvlog = 'off'.
  var logBuf = [], logTimer = null, logSeq = 0;
  var autoOn = true;
  try { autoOn = localStorage.getItem('tvlog') !== 'off'; } catch (err) { }
  var devId = 'x';
  try {
    devId = localStorage.getItem('tvdev');
    if (!devId) { devId = Math.random().toString(36).slice(2, 8); localStorage.setItem('tvdev', devId); }
  } catch (err) { }
  var appVer = '?';
  try { if (window.ChordsTvApp && window.ChordsTvApp.version) appVer = 'v' + window.ChordsTvApp.version(); } catch (err) { }
  var devModel = '';
  try { if (window.ChordsTvApp && window.ChordsTvApp.model) devModel = window.ChordsTvApp.model(); } catch (err) { }
  function pushLine(text) {
    logSeq++;
    logBuf.push(new Date().toISOString().slice(11, 23) + ' #' + logSeq + ' ' + text);
    if (logBuf.length > 300) logBuf.splice(0, logBuf.length - 300);
    if (!logTimer) logTimer = setTimeout(flushLog, 5000);
  }
  function autoLog(text) { if (autoOn || dbgOn) pushLine(text); }
  function logLine(text) { if (dbgOn) pushLine(text); }
  function flushLog() {
    logTimer = null;
    if (!logBuf.length) return;
    var lines = logBuf.splice(0, 60);
    try {
      fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ver: appVer, dev: devId, model: devModel, lines: lines }), keepalive: true }).catch(function () { });
    } catch (err) { }
    if (logBuf.length) logTimer = setTimeout(flushLog, 1000);
  }
  // גלילה אוטומטית: כל 3 שניות רושמים איפה הדף ובאיזה קצב, כדי לראות אם היא באמת זזה בטלוויזיה
  // ---------- גלילה אוטומטית משלנו (בטלוויזיה הגלילה של האתר כמעט לא זזה) ----------
  // מהירות = הקצב שמוצג באתר (♩), כך ש"האץ"/"האט"/"הקש קצב" של האתר ממשיכים לשלוט בה.
  var tvScroll = { on: false, pos: 0, last: 0, bpm: 90, readAt: 0 };
  function readBpm() {
    var bar = document.querySelector('.pills-bottom');
    var m = bar && (bar.textContent || '').match(/♩(\d+)/);
    if (m) tvScroll.bpm = +m[1];
  }
  function playButton() {
    var bar = document.querySelector('.pills-bottom');
    return bar && bar.querySelector('button');
  }
  var toastEl = null, toastT = null;
  function speedText() {
    var b = tvScroll.bpm;
    return 'מהירות ♩' + b + (b >= 240 ? '  (מקסימום)' : b <= 30 ? '  (מינימום)' : '');
  }
  // "הקש קצב" בשלט: מודדים את הזמן בין הלחיצות בעצמנו (השלט שולח לחיצות לא אחידות),
  // ומשנים את הקצב באתר בעזרת "האץ"/"האט". לחיצות מהר מדי (פחות מ-0.3 שניות) לא נחשבות.
  var taps = [];
  function remoteTap() {
    var now = Date.now();
    if (taps.length && now - taps[taps.length - 1] > 2500) taps = [];
    if (taps.length && now - taps[taps.length - 1] < 300) return;
    taps.push(now);
    if (taps.length > 5) taps.shift();
    if (taps.length < 2) { toast('הקש קצב: לחץ שוב בקצב השיר'); return; }
    var avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
    var target = Math.max(30, Math.min(240, Math.round(60000 / avg)));
    readBpm();
    var diff = Math.round((target - tvScroll.bpm) / 2);
    var lbl = diff > 0 ? 'האץ' : 'האט';
    // האתר מעדכן את הקצב רק פעם אחת לכל "סבב", לכן לוחצים בהפרשים קטנים
    var n = Math.min(Math.abs(diff), 105);
    for (var k = 0; k < n; k++) setTimeout(function () {
      var b = [].slice.call(document.querySelectorAll('.pills-bottom button')).filter(function (x) {
        return (x.getAttribute('aria-label') || x.textContent || '').trim() === lbl;
      })[0];
      if (b) b.click();
    }, k * 20);
    setTimeout(function () { readBpm(); toast(speedText()); }, n * 20 + 120);
  }
  function toast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483646;' +
        'background:rgba(0,0,0,.85);color:#fff;font:bold 20px sans-serif;padding:10px 22px;border-radius:12px;pointer-events:none';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text; toastEl.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.display = 'none'; }, 1500);
  }
  function stopTvScroll(why) {
    if (tvScroll.on) { toast('⏸ הגלילה נעצרה'); autoLog('SCROLLOFF ' + (why || 'user')); }
    tvScroll.on = false;
    root.classList.remove('tv-scrolling');
  }
  function startTvScroll() {
    var b = playButton();
    if (b) b.classList.add('tv-play');
    readBpm();
    var max = document.documentElement.scrollHeight - innerHeight;
    // בסוף השיר: מתחילים מההתחלה
    if (scrollY >= max - 5) window.scrollTo(0, 0);
    tvScroll.on = true; tvScroll.pos = scrollY; tvScroll.last = 0;
    toast('▶ גלילה פועלת  ♩' + tvScroll.bpm);
    autoLog('SCROLLON y=' + Math.round(scrollY) + ' bpm=' + tvScroll.bpm + ' max=' + max);
    root.classList.add('tv-scrolling');
    setTimeout(stepTvScroll, 30);
  }
  function stepTvScroll() {
    var ts = performance.now();
    if (!tvScroll.on) return;
    if (!document.querySelector('.song-page')) { stopTvScroll('left song'); return; }
    if (tvScroll.last) {
      var dt = Math.min(0.25, (ts - tvScroll.last) / 1000);
      if (ts - tvScroll.readAt > 400) { tvScroll.readAt = ts; readBpm(); var b = playButton(); if (b) b.classList.add('tv-play'); }
      // אם הדף זז בגלל משהו אחר (למשל חץ), ממשיכים מהמקום החדש
      if (Math.abs(scrollY - Math.round(tvScroll.pos)) > 4) tvScroll.pos = scrollY;
      tvScroll.pos += dt * tvScroll.bpm * 0.9; // קצב 90 = כ-80 נקודות בשנייה
      var max = document.documentElement.scrollHeight - innerHeight;
      if (tvScroll.pos >= max) { window.scrollTo(0, max); stopTvScroll('end of song'); return; }
      window.scrollTo(0, Math.round(tvScroll.pos));
    }
    tvScroll.last = ts;
    setTimeout(stepTvScroll, 30); // כ-30 פעמים בשנייה - חלק, וקל לסטרימר חלש
  }
  window.__chordsTvStopScroll = function () { var was = tvScroll.on; stopTvScroll(); return was; };
  var lastScrollY = -1;
  setInterval(function () {
    var bar = document.querySelector('.pills-bottom');
    if (!bar || !(tvScroll.on || /עצור/.test(bar.textContent || ''))) { lastScrollY = -1; return; }
    var y = Math.round(scrollY), m = (bar.textContent.match(/♩(\d+)/) || [])[1] || '?';
    autoLog('SCROLL y=' + y + ' moved=' + (lastScrollY < 0 ? 0 : y - lastScrollY) + ' bpm=' + m +
      ' max=' + (document.documentElement.scrollHeight - innerHeight));
    lastScrollY = y;
  }, 3000);
  if (!window.__chordsTvStarted) {
    window.__chordsTvStarted = true;
    autoLog('START tv.js v21 app=' + appVer + ' model=' + devModel + ' Chrome ' + ((navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || '?') +
      ' ' + innerWidth + 'x' + innerHeight + ' ' + (navigator.userAgent.match(/\(Linux;[^)]*\)/) || [''])[0]);
  }
  window.__chordsTvLog = logLine;

  function showDebug(key) {
    if (dbgOn && key !== '-') {
      // רושמים את המצב רגע אחרי הפעולה (אחרי שהסימון זז)
      setTimeout(function () { logLine(debugText(key).replace(/\n/g, ' | ')); }, 350);
    }
    if (!dbgOn || !dbg) return;
    var a = document.activeElement, d = 'none';
    if (a && a !== document.body) {
      var r = a.getBoundingClientRect();
      d = a.tagName.toLowerCase() + (a.className && typeof a.className === 'string' ? '.' + a.className.split(' ')[0] : '') +
        ' "' + ((a.getAttribute('aria-label') || a.textContent || a.value || '') + '').trim().slice(0, 20) + '" @' + Math.round(r.left) + ',' + Math.round(r.top);
    }
    var cv = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || '?';
    dbg.textContent = debugText(key);
  }
  function debugText(key) {
    var a = document.activeElement, d = 'none';
    if (a && a !== document.body) {
      var r = a.getBoundingClientRect();
      d = a.tagName.toLowerCase() + (a.className && typeof a.className === 'string' ? '.' + a.className.split(' ')[0] : '') +
        ' "' + ((a.getAttribute('aria-label') || a.textContent || a.value || '') + '').trim().slice(0, 20) + '" @' + Math.round(r.left) + ',' + Math.round(r.top);
    }
    var cv = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || '?';
    var screen = document.querySelector('.song-page') ? 'song' : document.querySelector('.results-wrap') ? 'results' :
      document.querySelector('.pl-view') ? 'playlists' : 'home';
    return 'tv.js v21 | Chrome ' + cv + ' | ' + innerWidth + 'x' + innerHeight + ' | screen: ' + screen +
      ' | scrollY: ' + Math.round(scrollY) +
      '\nkey: ' + key + ' | editing: ' + editing + '\nfocus: ' + d + '\ncandidates: ' + candidates().length +
      (lastErr ? '\nerror: ' + lastErr : '') + (dbgOn ? '\n(sending log)' : '');
  }
  function unusedOldDebug(key, d, cv) {
    return 'tv.js v3 | Chrome ' + cv + ' | ' + innerWidth + 'x' + innerHeight +
      '\nkey: ' + key + ' | editing: ' + editing + '\nfocus: ' + d + '\ncandidates: ' + candidates().length +
      (lastErr ? '\nerror: ' + lastErr : '');
  }
  window.__chordsTvEndEdit = function () { if (editing) setEditing(false); return true; };
  document.addEventListener('focusout', function (e) { if (editing && isText(e.target)) setEditing(false); }, true);
  // במגע (טלפון) לחיצה על התיבה נכנסת ישר להקלדה
  document.addEventListener('pointerdown', function (e) { if (isText(e.target)) editing = true; }, true);

  window.addEventListener('keydown', function (e) {
    var dir = DIRS[e.key];
    var active = document.activeElement;
    var hasFocus = active && active !== document.body && active.matches && active.matches(SELECTOR) && isVisible(active);

    // תיבת טקסט מסומנת
    if (hasFocus && isText(active)) {
      if (e.key === 'Enter') {
        // לא חוסמים את הלחיצה: הטלוויזיה עצמה פותחת את המקלדת שעל המסך
        if (!editing) { setEditing(true); return; }
        // במצב הקלדה: אישור = חיפוש. נותנים לאתר לחפש, ויוצאים ממצב הקלדה.
        setTimeout(function () { setEditing(false); }, 50);
        return;
      }
      if (editing && (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack')) {
        e.preventDefault(); e.stopPropagation(); setEditing(false); return;
      }
      if (editing && (dir === 'left' || dir === 'right')) return; // הזזת הסמן בתוך הטקסט
      if (editing && (dir === 'up' || dir === 'down')) setEditing(false);
    }
    if ((e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') && window.__chordsTvBack) {
      e.preventDefault();
      window.__chordsTvBack();
      return;
    }
    if (e.key === 'Enter' && hasFocus && active.getAttribute('data-tv-made')) {
      e.preventDefault();
      focusNewPanel();
      active.click();
      return;
    }
    if (e.key === 'Enter' && hasFocus && !isText(active)) focusNewPanel();
    if (e.key === 'PageDown') { e.preventDefault(); scrollPage(innerHeight * 0.8); return; }
    if (e.key === 'PageUp') { e.preventDefault(); scrollPage(-innerHeight * 0.8); return; }
    if (!dir) return;

    // בתוך תיבת טקסט: חיצים ימינה/שמאלה מזיזים את הסמן בטקסט
    if (hasFocus && active.tagName === 'SELECT') return;

    e.preventDefault();
    e.stopPropagation();

    // תוצאות חדשות (למשל חיפוש תוך כדי הקלדה) - מוודאים מיד שהן ניתנות לבחירה, בלי לחכות
    makeClickablesFocusable();
    var fromText = hasFocus && isText(active);

    if (!hasFocus && lastRect) {
      // הכפתור המסומן נעלם או הפך ללא פעיל (למשל "עמוד הבא" בעמוד האחרון) - מסמנים את הקרוב אליו
      var near = nearestTo(lastRect);
      if (near) { focusEl(near); return; }
    }
    if (!hasFocus) {
      var first = firstOnScreen();
      if (first) focusEl(first); else if (dir === 'up' || dir === 'down') scrollPage(dir === 'down' ? innerHeight * 0.7 : -innerHeight * 0.7);
      return;
    }

    // מתיבת החיפוש למעלה/למטה: רק למה שבאמת מתחתיה/מעליה (התוצאות), לא לכפתור שלידה
    var next = pickNext(active, dir, fromText && (dir === 'up' || dir === 'down'));
    if (!next && fromText) return; // התוצאות עוד לא הגיעו - נשארים בתיבה
    if (next) {
      var r = next.getBoundingClientRect();
      // מתיבת החיפוש תמיד קופצים לתוצאה, גם אם היא רחוקה (המקלדת על המסך מקטינה את החלון)
      var tooFar = !fromText && ((dir === 'down' && r.top > innerHeight * 1.3) || (dir === 'up' && r.bottom < -innerHeight * 0.3));
      if (!tooFar) { focusEl(next); return; }
    }
    if (dir === 'down' || dir === 'up') {
      scrollPage(dir === 'down' ? innerHeight * 0.7 : -innerHeight * 0.7);
      // אחרי הגלילה: אם הכפתור המסומן יצא מהמסך, מסמנים כפתור שנראה עכשיו
      setTimeout(function () {
        var a = document.activeElement, r = a && a.getBoundingClientRect && a.getBoundingClientRect();
        if (!r || r.bottom < 0 || r.top > innerHeight) {
          var f = firstOnScreen();
          if (f) f.focus({ preventScroll: true });
        }
      }, 450);
    }
  }, true);

  // ---------- 4. כפתור "חזור" בשלט ----------
  window.__chordsTvBack = function () {
    if (dbgOn) setTimeout(function () { logLine(debugText('Back').replace(/\n/g, ' | ')); }, 400);
    // במצב הקלדה: "חזור" רק יוצא מההקלדה, והסימון נשאר על התיבה
    if (editing) { setEditing(false); return true; }
    if (tvScroll.on) { stopTvScroll(); return true; }
    // א. תפריט או חלון פתוח? סוגרים אותו.
    var closers = Array.prototype.filter.call(document.querySelectorAll('button,[role=button],[tabindex]'), function (b) {
      var t = (b.textContent || '').trim();
      var l = b.getAttribute('aria-label') || '';
      return (t === '✕' || t === '×' || /סגור|close/i.test(l)) && isVisible(b);
    });
    if (closers.length) {
      closers[0].click();
      var back = opener; opener = null;
      setTimeout(function () {
        var a = document.activeElement;
        if (a && a !== document.body && isVisible(a)) return;
        if (back && document.contains(back) && isVisible(back)) focusEl(back);
        else { var n = lastRect && nearestTo(lastRect); if (n) focusEl(n); }
      }, 200);
      return true;
    }

    // ב. לא במסך הבית? חוזרים אליו.
    // מסך שיר, תוצאות חיפוש או פלייליסטים = לא במסך הבית
    var home = document.querySelector('button.brand,[aria-label="מסך הבית"]');
    var onHome = !document.querySelector('.song-page, .results-wrap, .pl-view');
    if (home && !onHome) {
      home.click(); window.scrollTo(0, 0);
      // אחרי החזרה למסך הבית הסימון עומד על תיבת החיפוש (ולא קופץ לכפתור התפריט)
      setTimeout(function () {
        var q = document.querySelector('input[type=search]');
        var f = (q && isVisible(q)) ? q : firstOnScreen();
        if (f) f.focus({ preventScroll: true });
      }, 300);
      return true;
    }

    return false; // במסך הבית - האפליקציה תציע לצאת
  };
})();
