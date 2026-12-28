// לשונית "Backing Track" בתפריט הצדדי: ליווי לנגינה מיוטיוב, לפי סגנון או חיפוש חופשי.
// עובד במגע ובשלט. קוד השלט (tv.js) מוצא לבד כפתורים רגילים, ו"חזור" לוחץ על כפתור ה-✕ הגלוי.
(function () {
  var STYLES = [
    ['בלוז', 'blues'], ['רוק', 'rock'], ['ג\'אז', 'jazz'], ['פאנק', 'funk'], ['פופ', 'pop'],
    ['בלדה', 'ballad'], ['רגאיי', 'reggae'], ['קאנטרי', 'country'], ['בוסה נובה', 'bossa nova'],
    ['לטיני', 'latin'], ['סול ו-R&B', 'soul r&b'], ['פולק אקוסטי', 'acoustic folk'],
    ['מטאל', 'metal'], ['מזרחי', 'middle eastern oriental'],
  ];

  var CSS =
    '.bt{position:fixed;inset:0;z-index:40;overflow-y:auto;background:var(--bg);color:var(--text);' +
    'padding:calc(12px + env(safe-area-inset-top)) 16px 32px}' +
    '.bt[hidden],.bt [hidden]{display:none!important}' +
    '.bt-in{max-width:1100px;margin:0 auto}' +
    '.bt-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}' +
    '.bt-head h2{margin:0;font-size:22px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.bt button{font:inherit;color:inherit;cursor:pointer}' +
    '.bt-x{flex:none;width:44px;height:44px;border:0;border-radius:12px;background:var(--surface-2)}' +
    '.bt-form{display:flex;gap:8px;margin-bottom:12px}' +
    '.bt-form input{flex:1;min-width:0;font:inherit;font-size:16px;color:var(--text);background:var(--surface);' +
    'border:1px solid var(--pill-border);border-radius:999px;padding:10px 16px}' +
    '.bt-form button,.bt-styles button,.bt-ctl button{border:1px solid var(--pill-border);border-radius:999px;' +
    'background:var(--surface);padding:9px 16px;font-size:15px}' +
    '.bt-styles{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}' +
    '.bt .bt-on{background:var(--pill-main);color:#141414;border-color:transparent;font-weight:700}' +
    '.bt-msg{color:var(--muted);padding:12px 4px}' +
    '.bt-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}' +
    '.bt-card{text-align:start;border:0;border-radius:12px;background:var(--surface);padding:0 0 10px;overflow:hidden}' +
    '.bt-pic{display:block;position:relative;aspect-ratio:16/9;background:var(--surface-2) center/cover}' +
    '.bt-len{position:absolute;bottom:6px;left:6px;background:#000c;color:#fff;border-radius:5px;padding:1px 6px;font-size:12px}' +
    '.bt-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;align-self:start;margin:8px 10px 4px;font-size:14px;line-height:1.35}' +
    '.bt-ch{display:block;margin:0 10px;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.bt-frame{display:block;border:0;width:100%;aspect-ratio:16/9;max-height:calc(100vh - 170px);border-radius:12px;background:#000}' +
    '.bt-ctl{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:14px}' +
    '@media(max-width:520px){.bt-list{grid-template-columns:1fr}.bt-card{display:grid;grid-template-columns:140px 1fr;' +
    'grid-template-rows:1fr auto;padding:0}.bt-pic{grid-row:1/3}.bt-ch{margin-bottom:8px}}' +
    '@media print{.bt{display:none}}';
  // מסך נמוך (טלוויזיה): הכפתור הנוסף לא דוחף את "יציאה מהאפליקציה" אל מחוץ למסך
  var MENU_CSS = '.menu-panel{overflow-y:auto}@media(max-height:600px){.menu-panel{gap:0}.menu-panel .menu-item{flex:none;padding-block:8px}}';

  function make(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  }
  function head(title, label, onClose) {
    var h = make('div', 'bt-head'), x = make('button', 'bt-x', '✕');
    h.append(make('h2', '', title), x);
    x.setAttribute('aria-label', label);
    x.addEventListener('click', onClose);
    return h;
  }

  var page, listView, playView, input, stylesBox, msg, list, frame, playBtn, loopBtn;
  var playing = false, loop = false, lastCard = null, request = 0;
  var afterStop = null; // מוגדר כשהנגן נפתח מחלונית הקריוקי: לאן חוזרים כשסוגרים אותו

  function build() {
    page = make('div', 'bt');
    page.hidden = true;
    page.dir = 'rtl';

    listView = make('div', 'bt-in');
    stylesBox = make('div', 'bt-styles');
    STYLES.forEach(function (s) {
      var b = make('button', '', s[0]);
      b.addEventListener('click', function () { input.value = ''; search(s[1], b); });
      stylesBox.appendChild(b);
    });
    var form = make('form', 'bt-form'), go = make('button', '', 'חפש');
    input = make('input');
    input.type = 'search';
    input.placeholder = 'למשל: blues A minor';
    input.setAttribute('aria-label', 'חיפוש ליווי ביוטיוב');
    go.type = 'submit';
    form.append(input, go);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (input.value.trim()) search(input.value.trim(), null);
    });
    msg = make('div', 'bt-msg');
    msg.setAttribute('role', 'status');
    list = make('div', 'bt-list');
    listView.append(head('Backing Track', 'סגור', close), stylesBox, form, msg, list);

    playView = make('div', 'bt-in');
    playView.hidden = true;
    var ctl = make('div', 'bt-ctl'), restart = make('button', '', '⏮ מההתחלה');
    playBtn = make('button', 'bt-on');
    loopBtn = make('button');
    playBtn.addEventListener('click', function () { command(playing ? 'pauseVideo' : 'playVideo'); });
    restart.addEventListener('click', function () { command('seekTo', [0, true]); command('playVideo'); });
    loopBtn.addEventListener('click', function () { loop = !loop; showState(); });
    ctl.append(playBtn, restart, loopBtn);
    playView.append(head('', 'סגור נגן', stop), ctl);

    page.append(listView, playView);
    document.body.appendChild(page);
  }

  function open() {
    if (!page) build();
    page.hidden = false;
    setBehind(true);
    if (!list.children.length) msg.textContent = 'בחר סגנון, או כתוב מה לחפש.';
    stylesBox.firstChild.focus({ preventScroll: true });
  }
  function close() {
    stop();
    page.hidden = true;
    setBehind(false);
    var menu = document.querySelector('.menu-btn');
    if (menu) menu.focus({ preventScroll: true });
  }
  // בזמן שהלשונית פתוחה, הדף שמאחוריה לא נגלל והשלט לא נכנס אליו
  function setBehind(on) {
    var root = document.getElementById('root');
    if (root) root.inert = on;
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }

  function search(words, button) {
    var mine = ++request;
    Array.prototype.forEach.call(stylesBox.children, function (b) { b.classList.toggle('bt-on', b === button); });
    list.textContent = '';
    msg.hidden = false;
    msg.textContent = 'מחפש ביוטיוב…';
    var q = /backing\s*track|ליווי|פלייבק/i.test(words) ? words : words + ' backing track';
    fetch('/api/youtube?q=' + encodeURIComponent(q)).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      if (mine !== request) return;
      msg.hidden = data.items.length > 0;
      msg.textContent = 'לא נמצאו תוצאות. נסה מילים אחרות.';
      data.items.forEach(function (v) { list.appendChild(card(v, play)); });
    }).catch(function () {
      if (mine === request) msg.textContent = 'החיפוש ביוטיוב לא הצליח. נסה שוב בעוד רגע.';
    });
  }

  function card(v, onPick) {
    var b = make('button', 'bt-card'), pic = make('span', 'bt-pic'), name = make('span', 'bt-name', v.title);
    pic.style.backgroundImage = 'url("https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/mqdefault.jpg")';
    pic.appendChild(make('span', 'bt-len', v.length));
    name.dir = 'auto';
    b.append(pic, name, make('span', 'bt-ch', v.channel));
    b.addEventListener('click', function () { lastCard = b; onPick(v); });
    return b;
  }

  function play(v) {
    if (frame) frame.remove();
    frame = make('iframe', 'bt-frame');
    frame.allow = 'autoplay; encrypted-media; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin'; // יוטיוב דורש לדעת מאיזה אתר מנגנים
    frame.title = v.title;
    frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(v.id) +
      '?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    // מבקש מהנגן לדווח לנו מתי הוא מנגן ומתי נגמר
    frame.addEventListener('load', function () { post({ event: 'listening', id: 'bt', channel: 'widget' }); });
    playView.querySelector('h2').textContent = v.title;
    playView.querySelector('h2').dir = 'auto';
    playView.insertBefore(frame, playView.lastChild);
    playing = false;
    showState();
    listView.hidden = true;
    playView.hidden = false;
    page.scrollTop = 0;
    playBtn.focus({ preventScroll: true });
  }
  function stop() {
    if (playView.hidden) return;
    frame.remove();
    frame = null;
    playView.hidden = true;
    listView.hidden = false;
    if (afterStop) {
      page.hidden = true;
      afterStop();
      afterStop = null;
    }
    focusLastCard();
    // קוד השלט עלול להזיז את הסימון לראש הדף מיד אחרי שהמסך מתחלף, לכן מחזירים אותו שוב
    setTimeout(function () { if (playView.hidden) focusLastCard(); }, 250);
  }
  // פותח רק את הנגן, בלי מסך הסגנונות (בשביל karaoke.js)
  function playOnly(v, onStop) {
    if (!page) build();
    afterStop = onStop;
    page.hidden = false;
    play(v);
  }
  function focusLastCard() {
    if (!lastCard || !lastCard.offsetParent) return;
    lastCard.focus({ preventScroll: true });
    lastCard.scrollIntoView({ block: 'center' });
  }
  function post(m) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(m), 'https://www.youtube.com'); }
  function command(name, args) { post({ event: 'command', func: name, args: args || [], id: 'bt', channel: 'widget' }); }
  function showState() {
    playBtn.textContent = playing ? '❚❚ עצור' : '▶ נגן';
    loopBtn.textContent = loop ? '🔁 ניגון חוזר: פועל' : '🔁 ניגון חוזר: כבוי';
    loopBtn.setAttribute('aria-pressed', loop);
  }
  window.addEventListener('message', function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== 'https://www.youtube.com') return;
    var d;
    try { d = JSON.parse(e.data); } catch (err) { return; }
    var state = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState;
    if (typeof state !== 'number') return;
    if (state === 0 && loop) { command('seekTo', [0, true]); command('playVideo'); return; }
    playing = state === 1 || state === 3;
    showState();
  });

  // ---------- הכפתור בתפריט הצדדי ----------
  // בלי המילה "חיפוש" בכפתור: קוד השלט מעביר כפתור כזה לתיבת החיפוש של השירים.
  function addMenuItem() {
    var panel = document.querySelector('.menu-panel');
    if (!panel || panel.querySelector('.bt-open')) return;
    var items = panel.querySelectorAll('.menu-item:not(.tv-exit)');
    if (!items.length) return;
    var b = make('button', 'menu-item bt-open'), label = make('span', 'menu-text', 'Backing Track');
    label.appendChild(make('small', '', 'ליווי לנגינה מיוטיוב, לפי סגנון'));
    b.append(make('span', 'menu-icon', '🎸'), label);
    b.addEventListener('click', function () {
      panel.querySelector('.menu-head button').click();
      open();
    });
    items[0].after(b); // מיד אחרי "חיפוש"
  }
  // החלקים שמשותפים עם חלונית הקריוקי (karaoke.js)
  window.ytParts = { make: make, head: head, card: card, playOnly: playOnly, setBehind: setBehind };

  document.head.appendChild(make('style', '', CSS + MENU_CSS));
  new MutationObserver(addMenuItem).observe(document.documentElement, { childList: true, subtree: true });
  addMenuItem();
})();
