// כפתור "קריוקי" במסך השיר: פותח חלונית עם פוסטר של השיר וגרסאות קריוקי של אותו השיר מיוטיוב.
// הכרטיסים, הנגן והעיצוב משותפים עם לשונית Backing Track (הקובץ backing-track.js נטען לפני הקובץ הזה).
(function () {
  var CSS =
    '.bt.kr{display:flex;align-items:center;justify-content:center;overflow:hidden;background:#000b;padding:16px}' +
    '.kr-box{display:flex;flex-direction:column;box-sizing:border-box;width:min(900px,100%);max-height:100%;padding:16px 18px;' +
    'border-radius:18px;background:var(--bg);border:1px solid var(--pill-border);box-shadow:0 12px 40px #0008}' +
    '.kr-box .bt-head{flex:none;align-items:flex-start}' +
    '.kr-song{display:flex;align-items:center;gap:14px;flex:1;min-width:0}' +
    '.kr-poster{flex:none;display:flex;align-items:center;justify-content:center;width:112px;height:112px;border-radius:12px;' +
    'font-size:44px;background:var(--surface-2) center/cover}' +
    '.kr-names{min-width:0}.kr-names h2{white-space:normal}' +
    '.kr-names div{margin-top:4px;color:var(--muted)}' +
    '.kr-scroll{overflow-y:auto;min-height:0;padding:5px;margin:-5px}' +
    '.kr-scroll .bt-msg{padding:28px 4px;text-align:center}' +
    '@media(max-width:520px){.bt.kr{align-items:flex-end;padding:0}' +
    '.kr-box{max-height:82%;border-radius:18px 18px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom))}}';

  var make = window.ytParts.make, panel, poster, title, singer, msg, list, shownFor = '', request = 0, posterRequest = 0;

  function songText(selector) {
    var el = document.querySelector('.song-page .song-titles ' + selector);
    return el ? el.textContent.trim() : '';
  }

  function build() {
    panel = make('div', 'bt kr');
    panel.hidden = true;
    panel.dir = 'rtl';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    var box = make('div', 'kr-box'), scroll = make('div', 'kr-scroll');
    var head = window.ytParts.head('', 'סגור קריוקי', close);
    title = head.querySelector('h2');
    singer = make('div');
    poster = make('div', 'kr-poster');
    poster.setAttribute('aria-hidden', 'true');
    var song = make('div', 'kr-song'), names = make('div', 'kr-names');
    names.append(title, singer);
    song.append(poster, names);
    head.prepend(song);
    msg = make('div', 'bt-msg');
    msg.setAttribute('role', 'status');
    list = make('div', 'bt-list');
    scroll.append(msg, list);
    box.append(head, scroll);
    panel.appendChild(box);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
    document.body.appendChild(panel);
  }

  function open() {
    var name = songText('h1'), artist = songText('.artist');
    if (!name) return;
    if (!panel) build();
    title.textContent = '🎤 קריוקי: ' + name;
    singer.textContent = artist;
    show();
    panel.querySelector('.bt-x').focus({ preventScroll: true });
    var song = name + ' ' + artist;
    if (song === shownFor) focusFirst(); else { showPoster(name, artist); search(song, name); }
  }
  function show() {
    panel.hidden = false;
    window.ytParts.setBehind(true);
  }
  function close() {
    request++;
    panel.hidden = true;
    window.ytParts.setBehind(false);
    var b = document.querySelector('.kr-open');
    if (b) b.focus({ preventScroll: true });
  }
  function focusFirst() {
    if (list.firstChild) list.firstChild.focus({ preventScroll: true });
  }

  // לפחות חצי ממילות שם השיר מופיעות בכותרת. לשיר לא מוכר יוטיוב מציע קריוקי של שירים אחרים.
  function sameSong(videoTitle, name) {
    var words = plain(name).split(' '), inTitle = plain(videoTitle).split(' ');
    return words.filter(function (w) { return inTitle.indexOf(w) >= 0; }).length * 2 >= words.length;
  }

  function search(song, name) {
    var mine = ++request;
    shownFor = '';
    list.textContent = '';
    msg.hidden = false;
    msg.textContent = 'מחפש גרסאות קריוקי…';
    var q = song + (/[א-ת]/.test(song) ? ' קריוקי' : ' karaoke');
    fetch('/api/youtube?q=' + encodeURIComponent(q)).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      if (mine !== request) return;
      // רק סרטונים שכתוב בהם שהם קריוקי או פלייבק, כדי שלא יופיע ביצוע רגיל של השיר
      var items = data.items.filter(function (v) { return /קריוקי|פלייבק|karaoke|playback|instrumental/i.test(v.title) && sameSong(v.title, name); }).slice(0, 12);
      msg.hidden = items.length > 0;
      msg.textContent = 'לא נמצאה גרסת קריוקי לשיר הזה.';
      items.forEach(function (v) { list.appendChild(window.ytParts.card(v, choose)); });
      shownFor = song;
      focusFirst();
    }).catch(function () {
      if (mine === request) msg.textContent = 'החיפוש ביוטיוב לא הצליח. נסה שוב בעוד רגע.';
    });
  }

  // ---------- הפוסטר ----------
  function plain(s) { return s.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9א-ת]+/g, ' ').trim(); }

  // עטיפת האלבום מהקטלוג הפתוח של Apple. הפנייה יוצאת מהמכשיר עצמו, כי Apple חוסם שרתים ששולחים הרבה בקשות.
  function albumCover(name, artist) {
    return fetch('https://itunes.apple.com/search?media=music&entity=song&limit=25&country=IL&term=' +
      encodeURIComponent(artist + ' ' + name)).then(function (r) { return r.json(); }).then(function (data) {
      var hit = data.results.filter(function (s) {
        return s.artworkUrl100 && plain(s.trackName) === plain(name) &&
          !/karaoke|tribute|קריוקי/i.test(s.artistName + ' ' + s.collectionName);
      })[0];
      return hit ? hit.artworkUrl100.replace('100x100', '300x300') : '';
    });
  }
  // אין עטיפה: התמונה של השיר המקורי ביוטיוב
  function videoPicture(name, artist) {
    return fetch('/api/youtube?q=' + encodeURIComponent(name + ' ' + artist)).then(function (r) { return r.json(); }).then(function (data) {
      var hit = data.items.filter(function (v) { return plain(v.title).indexOf(plain(name)) >= 0; })[0];
      return hit ? 'https://i.ytimg.com/vi/' + encodeURIComponent(hit.id) + '/mqdefault.jpg' : '';
    });
  }
  function showPoster(name, artist) {
    var mine = ++posterRequest;
    poster.style.backgroundImage = '';
    poster.textContent = '🎵';
    albumCover(name, artist).catch(function () { return ''; }).then(function (url) {
      return url || videoPicture(name, artist);
    }).then(function (url) {
      if (mine !== posterRequest || !url) return;
      poster.textContent = '';
      poster.style.backgroundImage = 'url("' + url + '")';
    }).catch(function () { /* נשאר הסמל 🎵 */ });
  }

  // הנגן תופס את כל המסך. כשסוגרים אותו חוזרים לחלונית, ומשם לשיר.
  function choose(v) {
    panel.hidden = true;
    window.ytParts.playOnly(v, show);
  }

  // האתר מצייר מחדש את מסך השיר, לכן מוודאים בכל שינוי שהכפתור קיים
  function addButton() {
    var row = document.querySelector('.song-page .pills-top');
    if (!row) {
      if (panel && !panel.hidden) close();
      return;
    }
    if (row.querySelector('.kr-open')) return;
    var b = make('button', 'pill kr-open', '🎤 קריוקי');
    b.addEventListener('click', open);
    var versions = row.querySelector('.pill-versions');
    if (versions) versions.after(b); else row.prepend(b);
  }

  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(addButton).observe(document.documentElement, { childList: true, subtree: true });
  addButton();
})();
