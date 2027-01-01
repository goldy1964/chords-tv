// "שירים דומים": כפתור במסך השיר שמציע שירים מאותו סגנון, ומהפלייליסטים של הנגן.
// הסגנונות כתובים כאן, בלי שירות חיצוני ובלי עלות. אתרי האקורדים נשאלים רק כשלוחצים על שיר, כדי לא להעמיס עליהם.
// להוספת שיר: שורה "שם|אמן" בסגנון שלו. שמות נוספים של אמן (למשל באנגלית): ב-ALSO.
(function () {
  if (!window.ytParts) return;
  var make = window.ytParts.make, COLORS = ['#ffc629', '#4fd8d0', '#ff7ac0', '#57b8ff', '#ff9f43', '#3ddc84', '#a78bfa', '#ff7d7d'];
  var STYLES = [
    ['שירי ארץ ישראל', 'he', ['ירושלים של זהב|נעמי שמר', 'על כל אלה|נעמי שמר', 'לו יהי|נעמי שמר', 'חורשת האקליפטוס|נעמי שמר', 'אנחנו שנינו מאותו הכפר|נעמי שמר', 'הכניסיני תחת כנפך|אריק איינשטיין',
      'לונדון|חוה אלברשטיין', 'שיר לשלום|להקת הנחל', 'בלדה לחובש|יהורם גאון', 'עוד לא אהבתי די|יהורם גאון', 'מה אברך|רבקה זהר', 'הדרך אל הכפר|רבקה זהר', 'באב אל וואד|שושנה דמארי', 'כלניות|שושנה דמארי']],
    ['רוק ישראלי', 'he', ['שיר המכולת|כוורת', 'המגפיים של ברוך|כוורת', 'נתתי לה חיי|כוורת', 'סוף עונת התפוזים|תמוז', 'אין מקום אחר|משינה', 'אהובתי|משינה', 'רכבת לילה לקהיר|משינה', 'להתראות נעורים שלום אהבה|משינה',
      'טיפ טיפה|טיפקס', 'יושבים בבית קפה|טיפקס', 'קח אותי|היהודים', 'מכה אפורה|מוניקה סקס', 'על הרצפה|מוניקה סקס', 'זמן סוכר|איפה הילד', 'ניצוצות|כנסיית השכל', 'רדיו חזק|תיסלם']],
    ['שירי משוררים וזמרים־יוצרים', 'he', ['אני ואתה|אריק איינשטיין', 'עוף גוזל|אריק איינשטיין', 'סע לאט|אריק איינשטיין', 'אדם בתוך עצמו|שלום חנוך', 'מחכים למשיח|שלום חנוך', 'קח לך אישה|שלום חנוך', 'טרמינל לומינלט|מאיר אריאל', 'נשל הנחש|מאיר אריאל', 'עטור מצחך|אריק איינשטיין', 'יושב על הגדר|אריק איינשטיין',
      'יש בי אהבה|אריק איינשטיין', 'משבר אמון|דני ליטני', 'זן נדיר|קורין אלאל', 'אין לי ארץ אחרת|קורין אלאל', 'שיר אהבה בדואי|דויד ברוזה', 'יהיה טוב|דויד ברוזה', 'מתחת לשמיים|דויד ברוזה', 'האישה שאיתי|דויד ברוזה', 'תרקוד|שלמה ארצי']],
    ['פופ־רוק ישראלי', 'he', ['תרקוד|שלמה ארצי', 'ירח|שלמה ארצי', 'גבר הולך לאיבוד|שלמה ארצי', 'פתאום כשלא באת|שלמה ארצי', 'פנים אל מול פנים|יהודה פוליקר', 'הצל ואני|יהודה פוליקר', 'דברים שרציתי לומר|יהודה פוליקר',
      'אור הירח|אביב גפן', 'לבכות לך|אביב גפן', 'בואי|עידן רייכל', 'ממעמקים|עידן רייכל', 'רוב השעות|עידן רייכל', 'אם אלה החיים|קרן פלס', 'תתארו לכם|שלמה ארצי', 'יש לך אותי|רמי קלינשטיין', 'תפוחים ותמרים|רמי קלינשטיין', 'שביל הבריחה|ריטה', 'לאורך הים|עפרה חזה', 'שיר הפרחה|עפרה חזה', 'תפילה|עפרה חזה', 'בוא|ריטה']],
    ['ים תיכוני ומזרחי', 'he', ['הפרח בגני|זוהר ארגוב', 'אלינור|זוהר ארגוב', 'ים של דמעות|זוהר ארגוב', 'בדד|זוהר ארגוב', 'שבחי ירושלים|אביהו מדינה', 'אל תשליכני|אביהו מדינה', 'יפה שלי|איל גולן', 'מציאות אחרת|איל גולן', 'צליל מיתר|איל גולן',
      'נערי שובה אלי|מרגלית צנעני', 'תודה|חיים משה', 'לינדה לינדה|חיים משה', 'אהבת חיי|חיים משה', 'בלבלי אותו|קובי פרץ', 'שני משוגעים|עומר אדם', 'מודה אני|עומר אדם']],
    ['פופ ישראלי חדש', 'he', ['נגמר|עידן עמדי', 'כאב של לוחמים|עידן עמדי', 'חלק מהזמן|עידן עמדי', 'ילד של אבא|מוקי', 'לב חופשי|מוקי', 'מדברים על שלום|מוקי', 'תל אביב|עומר אדם', 'מהפכה של שמחה|עומר אדם', 'בניתי עליך|עדן בן זקן', 'מלכת השושנים|עדן בן זקן', 'גולדן בוי|נדב גדג\'', 'שווים|חנן בן ארי', 'אם תרצי|חנן בן ארי', 'החיים שלנו תותים|חנן בן ארי', 'לראות את האור|יובל דיין', 'לאסוף|יובל דיין', 'עד שתחזור|יובל דיין']],
    ['שירי נשמה ואמונה', 'he', ['קטונתי|יונתן רזאל', 'לשוב הביתה|ישי ריבו', 'סדר העבודה|ישי ריבו', 'הלב שלי|ישי ריבו', 'והיא שעמדה|יונתן רזאל', 'אם אשכחך ירושלים|יעקב שוואקי', 'רחם|יעקב שוואקי', 'אבא|אביתר בנאי', 'יפה כלבנה|אביתר בנאי', 'יש לי סיכוי|אביתר בנאי', 'היום|אהוד בנאי', 'עיר מקלט|אהוד בנאי', 'דוד ושאול|אהוד בנאי', 'בלוז כנעני|אהוד בנאי', 'מהרי נא|אהוד בנאי']],
    ['בלוז', 'en', ['The Thrill Is Gone|B.B. King', 'Sweet Home Chicago|Robert Johnson', 'Cross Road Blues|Robert Johnson', 'Hoochie Coochie Man|Muddy Waters', 'Mannish Boy|Muddy Waters', 'Pride And Joy|Stevie Ray Vaughan', 'Texas Flood|Stevie Ray Vaughan', 'Before You Accuse Me|Eric Clapton', 'Cocaine|Eric Clapton', 'Layla|Eric Clapton', 'Still Got The Blues|Gary Moore', 'Parisienne Walkways|Gary Moore', 'Red House|Jimi Hendrix', 'Boom Boom|John Lee Hooker', 'Born Under A Bad Sign|Albert King', 'I\'d Rather Go Blind|Etta James']],
    ['בלדות גיטרה', 'en', ['Tears In Heaven|Eric Clapton', 'Wonderful Tonight|Eric Clapton', 'Change The World|Eric Clapton', 'Old Love|Eric Clapton', 'Wish You Were Here|Pink Floyd', 'Dust In The Wind|Kansas', 'More Than Words|Extreme', 'Nothing Else Matters|Metallica', 'Knockin\' On Heaven\'s Door|Bob Dylan', 'Angie|The Rolling Stones', 'Brothers In Arms|Dire Straits', 'Romeo And Juliet|Dire Straits', 'Hey There Delilah|Plain White T\'s', 'Hallelujah|Jeff Buckley', 'Hallelujah|Leonard Cohen', 'Fast Car|Tracy Chapman', 'Perfect|Ed Sheeran', 'Thinking Out Loud|Ed Sheeran']],
    ['רוק קלאסי', 'en', ['Hotel California|Eagles', 'Take It Easy|Eagles', 'Stairway To Heaven|Led Zeppelin', 'Sultans Of Swing|Dire Straits', 'Money For Nothing|Dire Straits', 'Comfortably Numb|Pink Floyd', 'Another Brick In The Wall|Pink Floyd', 'Smoke On The Water|Deep Purple', 'Sweet Home Alabama|Lynyrd Skynyrd', 'Free Bird|Lynyrd Skynyrd', 'Paint It Black|The Rolling Stones', 'Satisfaction|The Rolling Stones', 'House Of The Rising Sun|The Animals', 'Have You Ever Seen The Rain|Creedence Clearwater Revival', 'Bad Moon Rising|Creedence Clearwater Revival', 'Proud Mary|Creedence Clearwater Revival', 'All Along The Watchtower|Jimi Hendrix', 'Hey Joe|Jimi Hendrix', 'Sunshine Of Your Love|Cream', 'White Room|Cream']],
    ['ביטלס ופופ שנות ה־60', 'en', ['Let It Be|The Beatles', 'Hey Jude|The Beatles', 'Yesterday|The Beatles', 'Here Comes The Sun|The Beatles', 'Something|The Beatles', 'While My Guitar Gently Weeps|The Beatles', 'Imagine|John Lennon', 'Stand By Me|Ben E. King', 'Can\'t Help Falling In Love|Elvis Presley', 'Brown Eyed Girl|Van Morrison', 'California Dreamin\'|The Mamas & The Papas', 'I\'m A Believer|The Monkees', 'Unchained Melody|The Righteous Brothers', 'Oh Pretty Woman|Roy Orbison']],
    ['פולק', 'en', ['Blowin\' In The Wind|Bob Dylan', 'The Times They Are A-Changin\'|Bob Dylan', 'Mr. Tambourine Man|Bob Dylan', 'The Sound Of Silence|Simon & Garfunkel', 'The Boxer|Simon & Garfunkel', 'Mrs. Robinson|Simon & Garfunkel', 'Suzanne|Leonard Cohen', 'So Long, Marianne|Leonard Cohen', 'Father And Son|Cat Stevens', 'Wild World|Cat Stevens', 'Heart Of Gold|Neil Young', 'Old Man|Neil Young', 'Leaving On A Jet Plane|John Denver', 'Fire And Rain|James Taylor', 'You\'ve Got A Friend|James Taylor', 'Streets Of London|Ralph McTell']],
    ['רוק משנות ה־90 והלאה', 'en', ['Wonderwall|Oasis', 'Don\'t Look Back In Anger|Oasis', 'Creep|Radiohead', 'Karma Police|Radiohead', 'Zombie|The Cranberries', 'Linger|The Cranberries', 'Come As You Are|Nirvana', 'Smells Like Teen Spirit|Nirvana', 'Losing My Religion|R.E.M.', 'Under The Bridge|Red Hot Chili Peppers', 'Californication|Red Hot Chili Peppers', 'Yellow|Coldplay', 'Fix You|Coldplay', 'The Scientist|Coldplay', 'Iris|Goo Goo Dolls', 'With Or Without You|U2', 'One|U2', 'Black|Pearl Jam']],
    ['קאנטרי', 'en', ['Ring Of Fire|Johnny Cash', 'Folsom Prison Blues|Johnny Cash', 'Hurt|Johnny Cash', 'Jolene|Dolly Parton', 'Take Me Home, Country Roads|John Denver', 'Tennessee Whiskey|Chris Stapleton', 'On The Road Again|Willie Nelson', 'Always On My Mind|Willie Nelson', 'Wagon Wheel|Old Crow Medicine Show', 'The Gambler|Kenny Rogers', 'Friends In Low Places|Garth Brooks', 'Crazy|Patsy Cline']],
    ['סול, פאנק ורגאיי', 'en', ['Ain\'t No Sunshine|Bill Withers', 'Lean On Me|Bill Withers', 'Sitting On The Dock Of The Bay|Otis Redding', 'Superstition|Stevie Wonder', 'Isn\'t She Lovely|Stevie Wonder', 'I Wish|Stevie Wonder', 'Georgia On My Mind|Ray Charles', 'Hit The Road Jack|Ray Charles', 'No Woman No Cry|Bob Marley', 'Redemption Song|Bob Marley', 'Three Little Birds|Bob Marley', 'Is This Love|Bob Marley', 'Valerie|Amy Winehouse', 'Rehab|Amy Winehouse', 'Back To Black|Amy Winehouse']],
    ['הארד רוק ומטאל', 'en', ['Enter Sandman|Metallica', 'The Unforgiven|Metallica', 'Fade To Black|Metallica', 'Highway To Hell|AC/DC', 'Back In Black|AC/DC', 'Paranoid|Black Sabbath', 'Iron Man|Black Sabbath', 'Sweet Child O\' Mine|Guns N\' Roses', 'November Rain|Guns N\' Roses', 'Patience|Guns N\' Roses', 'Still Loving You|Scorpions', 'Wind Of Change|Scorpions', 'Livin\' On A Prayer|Bon Jovi', 'Wanted Dead Or Alive|Bon Jovi', 'Soldier Of Fortune|Deep Purple']],
  ].map(function (s) {
    return { name: s[0], lang: s[1], songs: s[2].map(function (x) { var p = x.split('|'); return { title: p[0], artist: p[1] }; }) };
  });
  // שם אחר של אותו אמן, כפי שהוא מופיע באתרי האקורדים
  var ALSO = {
    'ofra haza': 'עפרה חזה', 'naomi shemer': 'נעמי שמר', 'arik einstein': 'אריק איינשטיין', 'idan raichel': 'עידן רייכל', 'the idan raichel project': 'עידן רייכל', 'הפרויקט של עידן רייכל': 'עידן רייכל',
    'shlomo artzi': 'שלמה ארצי', 'shalom hanoch': 'שלום חנוך', 'יהודית רביץ': 'קורין אלאל', 'גידי גוב': 'כוורת', 'דני סנדרסון': 'כוורת', 'מזי כהן': 'קורין אלאל', 'יצחק קלפטר': 'תמוז', 'אריאל זילבר': 'תמוז', 'מתי כספי': 'אריק איינשטיין', 'שמוליק קראוס': 'אריק איינשטיין',
    'גלי עטרי': 'ריטה', 'בועז שרעבי': 'חיים משה', 'שרית חדד': 'איל גולן', 'משה פרץ': 'איל גולן', 'ליאור נרקיס': 'קובי פרץ', 'דודו אהרון': 'איל גולן', 'זהבה בן': 'מרגלית צנעני', 'נתן גושן': 'עידן עמדי', 'אושר כהן': 'עדן בן זקן', 'עידן חביב': 'עידן עמדי', 'הדג נחש': 'מוקי', 'ברי סחרוף': 'משינה', 'רמי פורטיס': 'משינה', 'אתניקס': 'טיפקס', 'בנזין': 'משינה',
    'derek and the dominos': 'eric clapton', 'mark knopfler': 'dire straits', 'paul mccartney': 'john lennon', 'george harrison': 'the beatles', 'paul simon': 'simon and garfunkel', 'joan baez': 'bob dylan', 'bob marley and the wailers': 'bob marley', 'joe bonamassa': 'gary moore', 'the eagles': 'eagles',
  };

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '').replace(/&/g, ' and ').replace(/['’`"״׳.]/g, '')
      .replace(/וו/g, 'ו').replace(/יי/g, 'י').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '');
  }
  var also = {};
  Object.keys(ALSO).forEach(function (k) { also[norm(k)] = norm(ALSO[k]); });
  function artistKey(a) { var k = norm(a); return also[k] || k; }
  // "Danny Sanderson (דני סנדרסון)" - כך Ultimate Guitar כותב אמנים ישראלים: בודקים כל אחד מהשמות
  function names(a) {
    var m = /^(.*?)\s*[([](.+?)[)\]]\s*$/.exec(String(a || ''));
    return m && m[1] ? [m[1], m[2]] : [a];
  }
  function hebrewName(a) { return names(a).filter(function (n) { return /[\u05d0-\u05ea]/.test(n); })[0] || names(a)[0] || ''; }
  function sameArtist(a, b) { return names(a).some(function (x) { return names(b).some(function (y) { return sameName(x, y); }); }); }
  function sameName(a, b) { // "דני ליטני ויהודית רביץ" הוא גם דני ליטני
    a = artistKey(a); b = artistKey(b);
    return !!a && !!b && (a === b || (' ' + a + ' ').indexOf(' ' + b + ' ') >= 0 || (b.length > 4 && a.indexOf(b + ' ו') === 0));
  }
  function sameTitle(a, b) { a = norm(a); b = norm(b); return !!a && !!b && (a === b || (b.length > 5 && a.indexOf(b) >= 0)); }

  // הסגנון של השיר: קודם לפי השיר עצמו, ואם הוא לא ברשימה - הסגנון שבו לאמן הכי הרבה שירים
  function styleOf(title, artist) {
    var best = null, most = 0;
    STYLES.forEach(function (s) {
      var n = 0;
      s.songs.forEach(function (x) { n += sameTitle(title, x.title) ? (sameArtist(artist, x.artist) ? 100 : 50) : sameArtist(artist, x.artist) ? 1 : 0; });
      if (n > most) { most = n; best = s; }
    });
    return best;
  }
  function shuffle(list) {
    list = list.slice();
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }
  // עד שני שירים מכל אמן, כדי שיהיה גיוון
  function suggest(title, artist, many, style) {
    var count = {};
    return shuffle(style.songs).filter(function (x) {
      if (sameTitle(title, x.title)) return false;
      var k = artistKey(x.artist);
      count[k] = (count[k] || 0) + 1;
      return count[k] <= 2;
    }).slice(0, many);
  }
  // שירים שכבר יש לנגן בפלייליסטים, מאותו אמן או מאותו סגנון
  function mine(title, artist, style, url) {
    var lists, seen = {}, out = [];
    try { lists = JSON.parse(localStorage.getItem('playlists')) || []; } catch (e) { return []; }
    lists.forEach(function (p) {
      (p.songs || []).forEach(function (s) {
        var key = norm(s.title);
        if (!s.url || s.url === url || seen[key] || sameTitle(title, s.title)) return;
        var near = sameArtist(s.artist, artist) ? 2 : style && style.songs.some(function (x) { return sameArtist(s.artist, x.artist); }) ? 1 : 0;
        if (!near) return;
        seen[key] = 1;
        out.push({ title: s.title, artist: s.artist, url: s.url, near: near });
      });
    });
    return shuffle(out).sort(function (a, b) { return b.near - a.near; }).slice(0, 6);
  }
  window.__similar = { styles: STYLES, styleOf: styleOf, suggest: suggest };

  // ---------- המסך ----------
  var CSS =
    '.sm{max-width:1100px;margin:0 auto}.sm h3{margin:18px 0 10px;font-size:17px}.sm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}' +
    '.bt .sm-card{min-width:0;min-height:60px;padding:8px 16px;border:1px solid var(--c);border-radius:16px;background:var(--surface);text-align:start}' +
    '.sm-card b,.sm-card small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right}.sm-card b{font-size:16px}.sm-card small{margin-top:2px;color:var(--muted);font-size:13.5px}' +
    '.sm-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.bt .sm-row button{min-height:42px;padding:8px 16px;border:1px solid var(--c);border-radius:999px;background:var(--surface);font-size:15px}.bt .sm-row .sm-on{background:var(--surface-2);font-weight:700}' +
    '.sm-say{min-height:24px;margin:10px 0 0;color:var(--muted)}' +
    'html.tv-keys .sm button:focus{outline:4px solid var(--text)!important;outline-offset:2px!important}' +
    // בטלוויזיה הכותרת וה-✕ נשארים למעלה גם כשיורדים ברשימה
    '.sm-page .bt-head{position:sticky;top:calc(-12px - env(safe-area-inset-top));z-index:1;padding:8px 0;background:var(--bg)}' +
    '@media(max-height:600px) and (min-width:800px){.bt.sm-page{padding-top:6px}.sm-page .bt-head{top:-6px;margin-bottom:0;padding:4px 0}.sm h3{margin:10px 0 7px;font-size:16px}.sm-grid{grid-template-columns:repeat(4,1fr);gap:9px}.bt .sm-card{min-height:52px;padding:5px 12px}.sm-row{margin-top:9px}.bt .sm-row button{min-height:36px;padding:4px 13px;font-size:14px}.sm-say{min-height:0;margin-top:6px}}' +
    '.pills-top>.pill.sm-open{order:-1;--c:#3ddc84}@media print{.sm-open{display:none!important}}';
  var page, body, say, busy = 0, song;
  function text(el) { return el ? el.textContent.trim() : ''; }
  function current() {
    var t = document.querySelector('.song-page .song-titles');
    if (!t || !t.children[0]) return null;
    var a = t.children[1];
    return { title: text(t.children[0]), artist: a && !a.classList.contains('nt-song') ? hebrewName(text(a)) : '' };
  }
  function button(cls, color, t, onClick) {
    var b = make('button', cls, t);
    b.style.setProperty('--c', color);
    b.addEventListener('click', onClick);
    return b;
  }
  function search(words) { // תוצאות החיפוש הרגילות של האתר
    var input = document.querySelector('form.search-pill input');
    close();
    if (!input) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, words);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.closest('form').requestSubmit();
  }
  function go(s) {
    if (s.url) { close(); window.__openSong(s.url); return; }
    var turn = ++busy, finder = window.__importList && window.__importList.look;
    // בלי התאמה ברורה מחפשים לפי שם השיר בלבד: כך הוא בראש התוצאות גם אם הזמר שרשום כאן שונה מזה שבאתר
    if (!finder) return search(s.title);
    setTimeout(function () { if (turn === busy && !page.hidden) search(s.title); }, 7000); // אתר איטי: לא משאירים את הנגן מחכה
    say.textContent = 'מחפש אקורדים ל"' + s.title + '"…';
    finder({ a: s.title, b: s.artist, sure: true }).then(function (r) {
      if (turn !== busy || page.hidden) return;
      var hit = r.hits[0];
      if (hit && hit.points >= 23) { close(); window.__openSong(hit.url); } // שם זהה, ואמן זהה או כתוב בשפה אחרת
      else if (r.failed && !hit) say.textContent = 'אתר האקורדים עמוס כרגע. נסה שוב בעוד כמה דקות.';
      else search(s.title);
    });
  }
  function cards(list, from) {
    var g = make('div', 'sm-grid');
    list.forEach(function (s, i) {
      var b = button('sm-card', COLORS[(i + from) % COLORS.length], '', function () { go(s); }), t = make('b', '', s.title), a = make('small', '', s.artist);
      t.dir = a.dir = 'auto';
      b.append(t, a);
      g.append(b);
    });
    return g;
  }
  function draw(style, guessed, focus) {
    body.textContent = '';
    busy++;
    say = make('p', 'sm-say');
    say.setAttribute('role', 'status');
    if (style) {
      body.append(make('h3', '', guessed ? 'בסגנון ' + style.name : 'מתוך: ' + style.name), cards(suggest(song.title, song.artist, 8, style), 0));
      var acts = make('div', 'sm-row');
      acts.append(button('sm-more', '#4fd8d0', '🔄 הצעות אחרות', function () { draw(style, guessed, '.sm-more'); }));
      if (song.artist) acts.append(button('', '#ffc629', 'עוד של ' + song.artist, function () { search(song.artist); }));
      body.append(acts, say);
    } else {
      body.append(make('p', 'sm-say', 'עוד לא מכיר את הסגנון של ' + (song.artist || 'השיר הזה') + '. אפשר לבחור סגנון:'), say);
      if (song.artist) { var one = make('div', 'sm-row'); one.append(button('', '#ffc629', 'עוד של ' + song.artist, function () { search(song.artist); })); body.append(one); }
    }
    var own = mine(song.title, song.artist, style);
    if (own.length) body.append(make('h3', '', 'מהפלייליסטים שלך'), cards(own, 3));
    var row = make('div', 'sm-row');
    STYLES.forEach(function (s, i) {
      var b = button('sm-style' + (s === style ? ' sm-on' : ''), COLORS[i % COLORS.length], s.name, function () { page.scrollTop = 0; draw(s, false, '.sm-on'); });
      b.setAttribute('aria-pressed', s === style);
      row.append(b);
    });
    body.append(make('h3', '', 'סגנון אחר'), row);
    var f = (focus && body.querySelector(focus)) || body.querySelector('button');
    if (f) f.focus({ preventScroll: true });
  }
  function open() {
    song = current();
    if (!song) return;
    if (!page) {
      page = make('div', 'bt sm-page');
      page.dir = 'rtl';
      body = make('div', 'sm');
      page.append(window.ytParts.head('🎵 שירים דומים', 'סגור', close), body);
      document.body.append(page);
    }
    page.querySelector('h2').textContent = '🎵 אם אהבת את "' + song.title + '"';
    page.hidden = false;
    page.scrollTop = 0;
    window.ytParts.setBehind(true);
    draw(styleOf(song.title, song.artist), true);
  }
  function close() {
    busy++;
    page.hidden = true;
    window.ytParts.setBehind(false);
    var focus = function () { var b = document.querySelector('.sm-open'); if (b && page.hidden) b.focus({ preventScroll: true }); };
    focus();
    setTimeout(focus, 250);
  }
  // ליד "מצב הופעה", בתחילת השורה: בטלפון השורה נגללת לצד, וכפתור בסופה לא נראה
  function place(row, b) { var stage = row.querySelector('.sg-open'); if (stage) stage.after(b); else row.prepend(b); }
  function look() {
    var row = document.querySelector('.song-page .pills-top');
    if (row && !row.querySelector('.sm-open')) place(row, button('pill sm-open', '#3ddc84', '🎵 שירים דומים', open));
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true });
  look();
})();
