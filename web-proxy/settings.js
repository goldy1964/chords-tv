// מסך ההגדרות, שנפתח מגלגל השיניים בבר העליון (הכפתור עצמו: lib/settings-menu.js).
// העיצוב והכלים משותפים עם backing-track.js, והסנכרון נפתח מ-sync.js. שניהם נטענים לפני הקובץ הזה.
// להוספת הגדרה: כותבים פונקציה שמחזירה שורה, ומוסיפים אותה לרשימה ROWS.
(function () {
  if (!window.ytParts) return;
  var make = window.ytParts.make, page, paints = [];
  var CSS =
    '.st{display:flex;flex-direction:column;gap:12px;max-width:720px;margin:0 auto}' +
    '.st-row{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;padding:12px 16px;border:1px solid var(--pill-border);border-radius:16px;background:var(--surface);text-align:start}' +
    '.st-icon{flex:none;width:28px;text-align:center;font-size:20px}' +
    '.st-text{flex:1;min-width:0;font-size:17px;font-weight:600}.st-text small{display:block;margin-top:2px;color:var(--muted);font-size:13px;font-weight:400}' +
    '.st-go{flex:none;color:var(--muted);font-size:20px}' +
    '.st-pick{display:flex;flex:none;gap:8px}.st-pick button{padding:9px 16px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface-2);font-size:15px}' +
    '.st-colors{flex-wrap:wrap}.st-colors .color-grid{flex:1 0 100%;grid-template-columns:repeat(5,1fr);margin:0}.st-colors .color-opt{padding:8px 2px;gap:4px}' +
    '@media(max-width:560px){.st-look{flex-wrap:wrap}.st-look .st-pick{flex:1 0 100%}.st-look .st-pick button{flex:1}.st-colors .color-grid{grid-template-columns:repeat(3,1fr)}}';

  function text(title, small) {
    var t = make('span', 'st-text', title);
    t.appendChild(make('small', '', small));
    return t;
  }
  // כפתורי בחירה, שאחד מהם מסומן. הסימון מתעדכן בכל פתיחה ואחרי כל בחירה.
  function choice(button, isOn, onClass, pick) {
    button.addEventListener('click', function () { pick(); paint(); });
    paints.push(function () {
      button.classList.toggle(onClass, isOn());
      button.setAttribute('aria-pressed', isOn());
    });
    return button;
  }
  // האתר מעדכן את window.__settings רגע אחרי הבחירה
  function paint() { setTimeout(function () { paints.forEach(function (f) { f(); }); }, 0); }
  function now() { return window.__settings; }

  function syncRow() {
    if (!window.__chordsSync) return null; // אין זיכרון במכשיר - אין סנכרון
    var row = make('button', 'st-row sy-open'); // לפי sy-open הקובץ sync.js מעדכן את שורת המצב
    row.append(make('span', 'st-icon', '🔄'), text('סנכרון בין מכשירים', window.__chordsSync.hint()), make('span', 'st-go', '‹'));
    row.addEventListener('click', function () {
      page.hidden = true;
      window.__chordsSync.open(function () { open(); row.focus({ preventScroll: true }); });
    });
    return row;
  }
  function lookRow() {
    var row = make('div', 'st-row st-look'), pick = make('div', 'st-pick');
    [['dark', 'כהה'], ['light', 'בהירה']].forEach(function (o) {
      pick.appendChild(choice(make('button', '', o[1]), function () { return now().theme === o[0]; }, 'bt-on', function () { now().setTheme(o[0]); }));
    });
    row.append(make('span', 'st-icon', '🌗'), text('תצוגה', 'כהה נוחה בבמה חשוכה, בהירה באור יום'), pick);
    return row;
  }
  function colorRow() {
    var row = make('div', 'st-row st-colors'), grid = make('div', 'color-grid');
    now().colors.forEach(function (c) {
      var b = make('button', 'color-opt'), sample = make('span', 'color-sample', 'Am7');
      sample.dir = 'ltr';
      b.append(sample, make('span', 'color-name', c.name));
      paints.push(function () { sample.style.color = c[now().theme] || now().plain[now().theme]; });
      grid.appendChild(choice(b, function () { return now().color === c.id; }, 'on', function () { now().setColor(c.id); }));
    });
    row.append(make('span', 'st-icon', '🎨'), text('צבע אקורדים', 'בהדפסה וב-PDF האקורדים תמיד בשחור'), grid);
    return row;
  }
  var ROWS = [syncRow, lookRow, colorRow];

  function build() {
    page = make('div', 'bt');
    page.dir = 'rtl';
    var box = make('div', 'st');
    box.appendChild(window.ytParts.head('הגדרות', 'סגור הגדרות', close));
    ROWS.forEach(function (row) {
      var el = row();
      if (el) box.appendChild(el);
    });
    page.appendChild(box);
    document.body.appendChild(page);
  }
  function open() {
    if (!page) build();
    page.hidden = false;
    window.ytParts.setBehind(true);
    paints.forEach(function (f) { f(); });
    page.querySelector('.st-row button,button.st-row').focus({ preventScroll: true });
  }
  function close() {
    page.hidden = true;
    window.ytParts.setBehind(false);
    var gear = document.querySelector('.settings-btn');
    if (gear) gear.focus({ preventScroll: true });
  }
  document.head.appendChild(make('style', '', CSS));
  window.__openSettings = open;
})();
