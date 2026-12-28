// קישור לשיר ב-Spotify בתיבת החיפוש: האפליקציה מחפשת לבד אקורדים לפי שם השיר, בלי שום התחברות.
// שם השיר מגיע מ-oEmbed, השירות הפתוח של Spotify לקישורים. הוא לא מוסר את שם האמן,
// ולכן מציגים מעל התוצאות את הנגן הרשמי של Spotify, שבו רואים מי שר, והמשתמש בוחר את הגרסה.
(function () {
  var LINK = /https:\/\/(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)\/[^\s]+/i;
  var box, run = 0, asked = '', ours = false;
  var css = document.createElement('style');
  css.textContent = '.sl{box-sizing:border-box;max-width:760px;margin:0 auto;padding:14px 16px 0;font:15px/1.5 system-ui,sans-serif;color:var(--text);text-align:right}' +
    '.sl p{margin:0 0 8px}.sl iframe{display:block;width:100%;height:80px;border:0;border-radius:12px}.sl:not(:has(~ .home)){display:none}'; // רק ליד תוצאות החיפוש, לא בתוך שיר או פלייליסט
  document.head.appendChild(css);

  function clear() {
    run++;
    asked = '';
    if (box) box.remove();
    box = null;
  }
  function say(form, text) {
    if (!box) {
      box = document.createElement('div');
      box.className = 'sl';
      box.dir = 'rtl';
      box.setAttribute('role', 'status');
    }
    box.textContent = '';
    var p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
    if (!box.isConnected) form.closest('.topbar').after(box);
  }
  function type(input, text) { // כך גם React יודע שהטקסט בתיבה השתנה
    ours = true;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    ours = false;
  }
  function find(input, link) {
    if (link === asked) return; // ההדבקה כבר הפעילה את החיפוש, וגם Enter נלחץ
    clear();
    asked = link;
    var mine = run, form = input.closest('form');
    if (/\/(playlist|album|artist|show|episode)\//.test(link)) {
      return say(form, /\/playlist\//.test(link)
        ? 'זה קישור לפלייליסט שלם, ו-Spotify לא מוסרת מקישור כזה את השירים שבו. אפשר להדביק קישור לשיר אחד, או להדביק את שמות השירים ב"ייבוא רשימת שירים" שבמסך הפלייליסטים.'
        : 'זה לא קישור לשיר. ב-Spotify פתח את השיר, ובחר "שיתוף" ואז "העתקת קישור".');
    }
    say(form, 'קורא את שם השיר מ-Spotify…');
    fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(link)).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) {
      if (mine !== run) return;
      var id = /^https:\/\/open\.spotify\.com\/embed\/track\/([A-Za-z0-9]{22})(\?|$)/.exec(d.iframe_url || '');
      if (!id || !d.title) return say(form, 'זה לא קישור לשיר. ב-Spotify פתח את השיר, ובחר "שיתוף" ואז "העתקת קישור".');
      say(form, 'זה השיר מהקישור. למטה, ליד הגרסה של אותו אמן, לחץ + כדי להוסיף לפלייליסט, או על השם כדי לפתוח אקורדים.');
      var player = document.createElement('iframe');
      player.src = 'https://open.spotify.com/embed/track/' + id[1];
      player.title = 'Spotify: ' + d.title;
      player.allow = 'encrypted-media; clipboard-write; fullscreen; picture-in-picture';
      box.appendChild(player);
      var tools = window.__importList;
      type(input, tools && tools.plain ? tools.plain(d.title) : d.title); // בלי תוספות כמו "Remastered"
      form.requestSubmit();
      input.blur(); // סוגר את המקלדת, כדי שיראו את התוצאות
    }).catch(function () {
      if (mine !== run) return;
      asked = '';
      say(form, 'לא הצלחתי לקרוא את הקישור מ-Spotify. בדוק שהקישור מלא, או כתוב את שם השיר.');
    });
  }
  function link(input) { var m = LINK.exec(input.value); return m && m[0]; }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (ours || !t.matches || !t.matches('form.search-pill input')) return;
    var l = link(t);
    if (l) setTimeout(function () { if (link(t) === l) find(t, l); }, 400); // אם מקלידים את הקישור ביד, מחכים שיסתיים
    else if (box) clear();
  }, true);
  document.addEventListener('submit', function (e) {
    var t = e.target.matches('form.search-pill') && e.target.querySelector('input'), l = t && link(t);
    if (!l) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // האתר לא מכיר קישורים של Spotify
    find(t, l);
  }, true);
})();
