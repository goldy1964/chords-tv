// כפתור "קריוקי" במסך השיר: פותח חלונית עם פוסטר של השיר וגרסאות קריוקי של אותו השיר מיוטיוב.
// הכרטיסים, הנגן והעיצוב משותפים עם לשונית Backing Track (הקובץ backing-track.js נטען לפני הקובץ הזה).
(function () {
  var CSS =
    // במסך רחב נגללת החלונית כולה ולא רק הרשימה: קוד השלט לא רואה כפתורים שנחתכו בתוך רשימה נגללת
    '.bt.kr{display:flex;background:#000b;padding:16px}' +
    '.kr-box{display:flex;flex-direction:column;box-sizing:border-box;width:min(900px,100%);margin:auto;padding:16px 18px;' +
    'border-radius:18px;background:var(--bg);border:1px solid var(--pill-border);box-shadow:0 12px 40px #0008}' +
    '.kr-box .bt-head{flex:none;align-items:flex-start}' +
    '.kr-song{display:flex;align-items:center;gap:14px;flex:1;min-width:0}' +
    '.kr-poster{flex:none;display:flex;align-items:center;justify-content:center;width:112px;height:112px;border-radius:12px;' +
    'font-size:44px;background:var(--surface-2) center/cover}' +
    '.kr-names{min-width:0}.kr-names h2{white-space:normal}' +
    '.kr-names div{margin-top:4px;color:var(--muted)}' +
    '.kr-scroll{padding:5px;margin:-5px}' +
    '.kr-scroll .bt-msg{padding:28px 4px;text-align:center}' +
    '.kr-part{margin:22px 2px 10px;font-size:17px}.kr-part small{color:var(--muted);font-size:13px;font-weight:400}' +
    '.kr-best{position:absolute;top:6px;right:6px;background:var(--pill-main);color:#141414;border-radius:5px;padding:1px 7px;font-size:12px;font-weight:700}' +
    '@media(max-width:520px){.bt.kr{overflow:hidden;padding:0}.kr-scroll{overflow-y:auto;min-height:0}' +
    '.kr-box{max-height:82%;margin:auto 0 0;border-radius:18px 18px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom))}}';

  var make = window.ytParts.make, panel, poster, title, singer, msg, list, moreTitle, moreList, shownFor = '', request = 0, posterRequest = 0;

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
    // מתחת לגרסאות עם המילים: פלייבק
    moreTitle = make('h3', 'kr-part', '🎵 פלייבק ');
    moreTitle.appendChild(make('small', '', 'ליווי לשירה, בדרך כלל בלי מילים על המסך'));
    moreList = make('div', 'bt-list');
    scroll.append(msg, list, moreTitle, moreList);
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
    if (song === shownFor) focusFirst(); else { showPoster(name, artist); search(song, name, artist); }
  }
  function show() {
    panel.hidden = false;
    window.ytParts.setBehind(true);
  }
  function close() {
    request++;
    panel.hidden = true;
    window.ytParts.setBehind(false);
    focusButton();
    // אחרי OK על ✕ קוד השלט מעביר את הסימון לכפתור התפריט, לכן מחזירים אותו שוב
    setTimeout(function () { if (panel.hidden) focusButton(); }, 250);
  }
  function focusButton() {
    var b = document.querySelector('.kr-open');
    if (b) b.focus({ preventScroll: true });
  }
  function focusFirst() {
    var first = list.firstChild || moreList.firstChild;
    if (first) first.focus({ preventScroll: true });
  }

  // ---------- בחירה ודירוג ----------
  // כמה ממילות השם (0 עד 1) מופיעות בכותרת הסרטון
  function share(words, videoTitle) {
    var inTitle = plain(videoTitle).split(' ');
    words = plain(words).split(' ');
    return words.filter(function (w) { return inTitle.indexOf(w) >= 0; }).length / words.length;
  }
  function seconds(length) { return length.split(':').reduce(function (sum, n) { return sum * 60 + Number(n); }, 0); }

  // סרטון של השיר הזה, ולא קטע קצר לדוגמה
  function sameSong(v, name) {
    return share(name, v.title) >= 0.5 && seconds(v.length) >= 100 && !/דמו|\bdemo\b/i.test(v.title);
  }
  // קריוקי עם מילים. "פלייבק" בכותרת, בלי "מילים", הוא בדרך כלל בלי מילים על המסך.
  function saysKaraoke(t) {
    return (/מילים|lyrics/i.test(t) ? /קריוקי|פלייבק|karaoke|playback|instrumental/i.test(t) : /קריוקי|karaoke/i.test(t) && !/פלייבק/.test(t)) &&
      !/ליווי|(no|without) lyrics|ללא מילים|בלי מילים/i.test(t);
  }
  // בלי ליווי שנועד לנגנים (סולו, תווי גיטרה, סקסופון) ובלי הקלטות שכבר יש בהן שירה
  function saysPlayback(t) {
    return /פלייבק|ליווי|רק תזמורת|קריוקי|playback|instrumental|backing track|karaoke/i.test(t) &&
      !/\bsolo\b|\btabs?\b|\bsax|guitarless|with (original )?vocals/i.test(t);
  }
  // הטובה ביותר: של אותו זמר, פופולרית, וקרובה למקור (לא בסולם אחר ולא בכלי אחד)
  function score(v, artist, place) {
    return (artist ? 3 * share(artist, v.title) : 0) + Math.log10((v.views || 0) + 10) - place * 0.1 -
      (/בנות|בנים|סולם|מקוצרת|\bkey\b|female|\bmale\b/i.test(v.title) ? 0.7 : 0) -
      (/פסנתר|גיטרה|piano|guitar|acoustic|אקוסטי/i.test(v.title + ' ' + v.channel) ? 0.5 : 0);
  }

  // האם מילים מתחלפות על המסך? יוטיוב שומר 3 תמונות מתוך כל סרטון. אם שלושתן זהות, זו תמונה קבועה בלי מילים.
  function framePixels(id, n) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onerror = reject;
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = 160; c.height = 90;
        var g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 160, 90);
        resolve(g.getImageData(0, 0, 160, 90).data);
      };
      img.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/mq' + n + '.jpg';
    });
  }
  function changed(a, b) {
    var count = 0;
    for (var i = 0; i < a.length; i += 4) {
      if (Math.abs((a[i] - b[i]) * 0.3 + (a[i + 1] - b[i + 1]) * 0.59 + (a[i + 2] - b[i + 2]) * 0.11) > 50) count++;
    }
    return count;
  }
  function hasWords(v) {
    var check = Promise.all([1, 2, 3].map(function (n) { return framePixels(v.id, n); })).then(function (f) {
      return Math.max(changed(f[0], f[1]), changed(f[1], f[2]), changed(f[0], f[2])) > 40;
    });
    // אם אי אפשר לבדוק, או שהרשת איטית, לא פוסלים את הסרטון
    var giveUp = new Promise(function (resolve) { setTimeout(resolve, 4000, true); });
    return Promise.race([check, giveUp]).catch(function () { return true; });
  }

  function ranked(items, artist) {
    return items.map(function (v, place) { return { v: v, score: score(v, artist, place) }; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return x.v; });
  }
  // מחלק את התוצאות לשתי רשימות מדורגות: קריוקי עם מילים, ופלייבק
  function sort(items, name, artist) {
    var same = items.filter(function (v) { return sameSong(v, name); });
    var karaoke = ranked(same.filter(function (v) { return saysKaraoke(v.title); }), artist).slice(0, 12);
    return Promise.all(karaoke.map(hasWords)).then(function (ok) {
      var still = karaoke.filter(function (v, i) { return !ok[i]; });
      var playback = same.filter(function (v) { return !saysKaraoke(v.title) && saysPlayback(v.title); });
      return {
        karaoke: karaoke.filter(function (v, i) { return ok[i]; }),
        playback: ranked(playback.concat(still), artist).slice(0, 9),
      };
    });
  }

  function youtube(words) {
    return fetch('/api/youtube?q=' + encodeURIComponent(words)).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) { return data.items; });
  }

  function search(song, name, artist) {
    var mine = ++request, hebrew = /[א-ת]/.test(song);
    shownFor = '';
    list.textContent = moreList.textContent = '';
    moreTitle.hidden = true;
    msg.hidden = false;
    msg.textContent = 'מחפש גרסאות קריוקי…';
    Promise.all([
      youtube(song + (hebrew ? ' קריוקי' : ' karaoke')),
      // בלי תוצאות הפלייבק עדיין יש מה להציג
      youtube(song + (hebrew ? ' פלייבק' : ' instrumental')).catch(function () { return []; }),
    ]).then(function (found) {
      var ids = {};
      return sort(found[0].concat(found[1]).filter(function (v) { return !ids[v.id] && (ids[v.id] = true); }), name, artist);
    }).then(function (parts) {
      if (mine !== request) return;
      msg.hidden = parts.karaoke.length > 0;
      msg.textContent = 'לא נמצאה גרסת קריוקי עם מילים לשיר הזה.';
      parts.karaoke.forEach(function (v, i) {
        var card = window.ytParts.card(v, choose);
        // בלי שם הזמר בכותרת אי אפשר לדעת שזה באמת אותו שיר, לכן לא ממליצים
        if (i === 0 && artist && share(artist, v.title) >= 0.5) card.querySelector('.bt-pic').appendChild(make('span', 'kr-best', '⭐ מומלץ'));
        list.appendChild(card);
      });
      moreTitle.hidden = !parts.playback.length;
      parts.playback.forEach(function (v) { moreList.appendChild(window.ytParts.card(v, choose)); });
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
    return youtube(name + ' ' + artist).then(function (items) {
      var hit = items.filter(function (v) { return plain(v.title).indexOf(plain(name)) >= 0; })[0];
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
