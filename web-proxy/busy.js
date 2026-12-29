// הודעה ברורה כשאתר האקורדים לא נותן לפתוח שיר (עמוס, או חוסם יותר מדי בקשות), עם כפתור "נסה שוב".
// נקרא מתוך lib/busy-hook.js. נשען על backing-track.js. לא מנסים שוב לבד, כדי לא להעמיס על האתר,
// ולא שומרים עותק של השירים: תנאי השימוש של Ultimate Guitar ושל Tab4U לא מתירים את זה.
(function () {
  var parts = window.ytParts;
  if (!parts) return;
  var make = parts.make, page, again, status, current = 0;
  document.head.appendChild(make('style', '',
    '.by{max-width:620px;margin:0 auto;padding-top:4vh;text-align:center;font-size:19px;line-height:1.55}.by-icon{font-size:52px;line-height:1}' +
    '.by h3{margin:12px 0 6px;font-size:26px}.by p{margin:0 0 16px;color:var(--muted)}.by .by-song{color:var(--text);font-weight:700}' +
    '.by-acts{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:22px 0 14px}' +
    '.by-acts>*{padding:13px 28px;border:0;border-radius:999px;background:var(--surface-2);color:var(--text);font:700 18px/1.3 system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
    '.bt .by-again{background:var(--pill-main);color:#141414}.by .by-now{min-height:1.5em;font-size:16px}'));

  function saved(url) { // השיר כפי שהוא רשום באחד הפלייליסטים, אם הוא שם
    try {
      var all = JSON.parse(localStorage.getItem('playlists')) || [];
      for (var i = 0; i < all.length; i++) for (var k = 0; k < all[i].songs.length; k++) if (all[i].songs[k].url === url) return all[i].songs[k];
    } catch (e) { /* לא ידוע */ }
    return null;
  }
  function hide() {
    current++;
    page.hidden = true;
    parts.setBehind(false);
  }
  function clock() { return new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); }

  window.__songFailed = function (error, url, retry, info) {
    var code = Number((/שגיאה (\d{3})/.exec(error && error.message) || [])[1]);
    if (code !== 429 && code < 500 || !code) return false; // שגיאה אחרת: ההודעה הרגילה של האתר
    if (!page) {
      page = make('div', 'bt');
      page.dir = 'rtl';
      page.hidden = true;
      document.body.appendChild(page);
    }
    var turn = ++current, open = page.hidden === false, ug = /ultimate-guitar\.com/.test(url), name = (info || saved(url) || {}).title;
    page.hidden = false;
    page.textContent = '';
    var b = make('div', 'by'), acts = make('div', 'by-acts');
    page.append(parts.head('השיר לא נפתח', 'סגור', hide), b);
    b.append(make('div', 'by-icon', '⏳'), make('h3', '', 'אתר האקורדים עמוס כרגע'));
    if (name) { var n = make('p', 'by-song', name); n.dir = 'auto'; b.append(n); }
    b.append(make('p', '', (ug ? 'Ultimate Guitar' : 'Tab4U') + ' לא נותן לפתוח את השיר ברגע זה. ' + (saved(url) ? 'השיר עדיין שמור אצלך. ' : '') + 'נסה שוב בעוד כמה דקות.'), acts);
    again = make('button', 'by-again', 'נסה שוב');
    status = make('p', 'by-now', open ? 'ניסיתי שוב ב-' + clock() + ', והאתר עדיין עמוס.' : '');
    status.setAttribute('role', 'status');
    acts.append(again);
    // בדפדפן אפשר לפתוח את השיר באתר שלו. באפליקציה הקישור היה מחליף את האפליקציה עצמה.
    if (!window.ChordsTvApp) {
      var a = make('a', '', 'פתח באתר ' + (ug ? 'Ultimate Guitar' : 'Tab4U'));
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      acts.append(a);
    }
    b.append(status);
    again.addEventListener('click', function () {
      if (again.disabled) return;
      again.disabled = true;
      status.textContent = 'מנסה לפתוח…';
      Promise.resolve(retry()).then(function () { if (turn === current) hide(); }); // נפתח, או ששגיאה אחרת מוצגת מתחת
    });
    parts.setBehind(true);
    again.focus();
    return true;
  };
})();
