// כלים לנגן: מטרונום וכיוון כלי נגינה. נפתח מהתפריט הצדדי ומכפתור במסך השיר.
// נשען על backing-track.js (מסך מלא), שנטען לפניו. המטרונום ממשיך גם כשהמסך סגור, עם כפתור עצירה צף.
// הצליל מהמיקרופון נבדק במכשיר עצמו בלבד: לא מוקלט, לא נשמר ולא נשלח.
(function () {
  // ---------- זיהוי גובה הצליל ----------
// הכיוון המקובל של כל כלי, מהמיתר הראשון שבשורה ועד האחרון. להוספת כלי: מוסיפים כאן שורה.
  var TUNINGS = [
    ['guitar', 'גיטרה', 'E2 A2 D3 G3 B3 E4'],
    ['dropd', 'גיטרה Drop D', 'D2 A2 D3 G3 B3 E4'],
    ['bass', 'גיטרה בס', 'E1 A1 D2 G2'],
    ['bass5', 'בס 5 מיתרים', 'B0 E1 A1 D2 G2'],
    ['ukulele', 'יוקללי', 'G4 C4 E4 A4'],
    ['violin', 'כינור', 'G3 D4 A4 E5'],
    ['viola', 'ויולה', 'C3 G3 D4 A4'],
    ['cello', "צ'לו", 'C2 G2 D3 A3'],
    ['mandolin', 'מנדולינה', 'G3 D4 A4 E5'],
    ['banjo', "בנג'ו 5 מיתרים", 'G4 D3 G3 B3 D4'],
    ['bouzouki', 'בוזוקי 8 מיתרים', 'C3 F3 A3 D4'],
    // בלי מיתרים קבועים: מזהים כל תו. המספר - בכמה חצאי טונים התו הכתוב של הכלי גבוה מהתו שנשמע
    ['any', 'כל כלי אחר', 0],
    ['bb', 'חצוצרה, קלרינט, סקסופון טנור (סי♭)', 2],
    ['eb', 'סקסופון אלט (מי♭)', 9],
    ['f', 'קרן יער (פה)', 7],
  ];
  var NOTES = ['C', 'C#', 'D', 'E♭', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B♭', 'B'];
  function free(t) { return typeof t[2] === 'number'; }
  function noteName(n) { return HEBREW[n[0]] + (n[1] === '#' ? ' דיאז' : n[1] ? ' במול' : ''); }
  var HEBREW = { C: 'דו', D: 'רה', E: 'מי', F: 'פה', G: 'סול', A: 'לה', B: 'סי' }, STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // 'A2' -> [שם בעברית, 'A2', 110]. לה של האוקטבה הרביעית = 440
  // צבע לכל משפחת כלים, וצבע לכל מיתר או תו
  var FAMILY = { guitar: '#ff9f43', dropd: '#ff9f43', bass: '#ff9f43', bass5: '#ff9f43', violin: '#a78bfa', viola: '#a78bfa', cello: '#a78bfa',
    ukulele: '#3ddc84', mandolin: '#3ddc84', banjo: '#3ddc84', bouzouki: '#3ddc84', any: '#2fd4e6', bb: '#ff7ac0', eb: '#ff7ac0', f: '#ff7ac0' };
  var RAINBOW = ['#ff7d7d', '#ff9f43', '#ffc629', '#3ddc84', '#57b8ff', '#c084fc'];
  function strings(tuning) {
    if (free(tuning)) return NOTES.map(function (n, i) { // הצליל שנשמע כשהכלי מנגן את התו הכתוב, סביב האוקטבה הרביעית
      return [noteName(n), n, 440 * Math.pow(2, ((i - tuning[2] + 12) % 12 - 9) / 12)];
    });
    return tuning[2].split(' ').map(function (n) { return [HEBREW[n[0]], n, 440 * Math.pow(2, (STEP[n[0]] - 9) / 12 + Number(n[1]) - 4)]; });
  }
  var tuning = TUNINGS[0], STRINGS;
  try { tuning = TUNINGS.filter(function (t) { return t[0] === localStorage.getItem('tunerFor'); })[0] || tuning; } catch (e) { /* אין זיכרון במכשיר */ }
  function choose(t) { tuning = t; STRINGS = strings(t); }
  choose(tuning);
  // שיטת McLeod: משווים את הגל לעצמו בהזזות שונות, וההזזה הראשונה שבה הוא חוזר על עצמו היא המחזור
  // low, high - המיתר הנמוך והגבוה של הכלי: מחפשים רק בסביבה שלהם
  function pitch(buf, rate, low, high) {
    if (low < 90) { // צלילים נמוכים צריכים קטע ארוך. מצמצמים את מספר הדגימות, כדי שגם טלפון חלש יספיק
      var by = high > 500 ? 2 : 4, small = new Float32Array(Math.floor(buf.length / by));
      for (var k = 0; k < small.length; k++) {
        for (var j = 0; j < by; j++) small[k] += buf[by * k + j] / by;
      }
      buf = small;
      rate /= by;
    }
    var n = buf.length, sum = 0, i, lag;
    for (i = 0; i < n; i++) sum += buf[i] * buf[i];
    if (Math.sqrt(sum / n) < 0.006) return 0; // שקט
    var max = Math.min(Math.floor(rate / (low * 0.75)), n >> 1), min = Math.floor(rate / (high * 1.4)), score = new Float32Array(max + 1);
    for (lag = 0; lag <= max; lag++) {
      var same = 0, power = 0;
      for (i = 0; i < n - lag; i++) { same += buf[i] * buf[i + lag]; power += buf[i] * buf[i] + buf[i + lag] * buf[i + lag]; }
      score[lag] = power ? 2 * same / power : 0;
    }
    var peaks = [], top = 0;
    lag = 1;
    while (lag < max && score[lag] > 0) lag++; // מדלגים על הפסגה שבהזזה 0
    for (; lag < max; lag++) {
      if (lag >= min && score[lag] > 0 && score[lag] > score[lag - 1] && score[lag] >= score[lag + 1]) { peaks.push(lag); top = Math.max(top, score[lag]); }
    }
    if (top < 0.8) return 0; // רעש, לא צליל
    var p = peaks.filter(function (x) { return score[x] >= top * 0.92; })[0];
    var a = score[p - 1], b = score[p], c = score[p + 1], bend = a - 2 * b + c;
    return rate / (p + (bend ? (a - c) / (2 * bend) : 0));
  }
  // המיתר הקרוב, וכמה סנטים (מאיות חצי טון) הצליל גבוה או נמוך ממנו
  function nearest(hz) {
    if (free(tuning)) {
      var steps = 12 * Math.log2(hz / 440) + 69 + tuning[2], whole = Math.round(steps);
      return { at: whole % 12, cents: (steps - whole) * 100 };
    }
    var best = null;
    STRINGS.forEach(function (s, i) {
      var cents = 1200 * Math.log2(hz / s[2]);
      if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { at: i, cents: cents };
    });
    return best;
  }

  window.__tools = { pitch: pitch, nearest: nearest, tunings: TUNINGS, strings: strings, choose: choose };
  if (!window.ytParts) return;
  var make = window.ytParts.make, page, ctx;

  var CSS =
    '.tl{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px;max-width:900px;margin:0 auto}' +
    '.tl-card{padding:16px;border:1px solid var(--pill-border);border-radius:16px;background:var(--surface);text-align:center}' +
    '.tl-card h3{margin:0 0 10px;font-size:18px}.tl-card p{margin:10px 0 0;color:var(--muted);font-size:14px;line-height:1.45}' +
    '.tl-big{font-size:54px;font-weight:700;line-height:1.1}.tl-big small{font-size:15px;font-weight:400;color:var(--muted);margin-inline-start:6px}' +
    '.tl-row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:12px}' +
    '.tl-row button{min-width:48px;min-height:44px;padding:8px 14px;border:1px solid var(--pill-border);border-radius:999px;background:var(--surface-2);font-size:16px}' +
    '.tl-dots{display:flex;justify-content:center;gap:10px;height:20px;margin-top:10px}' +
    '.tl-dots i{width:16px;height:16px;border-radius:50%;background:var(--surface-2);border:1px solid var(--pill-border)}' +
    '.tl-dots i.on{background:#3ddc84}.tl-dots i.on:first-child{background:#ffb340}' +
    '.tl-meter{position:relative;height:34px;margin:12px 8px 0;border-radius:10px;background:linear-gradient(90deg,transparent 45%,#3ddc8455 45% 55%,transparent 55%) var(--surface-2)}' +
    '.tl-meter i{position:absolute;top:3px;bottom:3px;left:50%;width:4px;margin-left:-2px;border-radius:2px;background:#ffb340;transition:left .1s}' +
    '.tl-good .tl-meter i{background:#3ddc84}.tl-say{min-height:26px;margin-top:10px;font-size:18px;font-weight:600}' +
    '.tl-picks{margin:0 0 4px}.tl-picks button{min-height:40px;padding:6px 12px;font-size:14px}' +
    '.tl-strings{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}' +
    '.tl-notes{grid-template-columns:repeat(4,1fr)}' +
    '.tl-strings button{padding:9px 4px;border:1px solid var(--pill-border);border-radius:12px;background:var(--surface-2);font-size:16px}' +
    '.tl-strings small{display:block;color:var(--muted);font-size:13px}.tl-strings .bt-on small{color:inherit}' +
    '.tl-chip{position:fixed;z-index:30;left:14px;bottom:calc(14px + env(safe-area-inset-bottom));padding:11px 18px;border:0;border-radius:999px;' +
    'background:#ffb340;color:#141414;font:700 15px system-ui,sans-serif;box-shadow:0 3px 12px #0008;cursor:pointer}.tl-chip[hidden]{display:none}' +
    // צבע לכל תיבה (--c), כמו במסך השיר: במסגרת תמיד, ובכל הכפתור כשהוא נבחר
    '.tl-card{--c:#ffc629;border-color:var(--c)}.tl-card.tl-tuner{--c:#4fd8d0}.tl-card h3{color:var(--c)}' +
    '[data-theme=light] .tl-card h3{color:inherit}' +
    '.tl-row button,.tl-strings button{border:2px solid var(--c)}' +
    '.bt .tl button.bt-on{background:var(--c);border-color:var(--c);color:#141414}' +
    '.tl-speed{--c:#2fd4e6}.tl-go{--c:#3ddc84}.tl-go button+button{--c:#ff7d7d}.tl-count{--c:#5b96ff}.tl-split{--c:#f27be0}' +
    // בשלט: מסגרת בצבע הטקסט, כדי שתבלוט ליד המסגרות הצבעוניות
    'html.tv-keys .tl button:focus{outline:4px solid var(--text)!important;outline-offset:2px!important}' +
    '.pills-top>.pill.tl-open{order:1;--c:#8fd16a}' +
    // מסך נמוך ורחב (טלוויזיה): הכול נכנס בלי גלילה, אחרת הכותרת וה-✕ נחתכים
    '@media(max-height:600px) and (min-width:800px){.bt.tl-page{padding-block:8px}.tl-page .bt-head{margin-bottom:6px}.tl-page .bt-head h2{font-size:19px}.tl-page .bt-x{width:36px;height:36px}' +
    '.tl{grid-template-columns:5fr 7fr;gap:12px;max-width:none}.tl-card{padding:9px 12px}.tl-card h3{margin-bottom:4px;font-size:16px}.tl-card p{margin-top:7px;font-size:13px}' +
    '.tl-big{font-size:50px}.tl-dots{height:16px;margin-top:5px}.tl-dots i{width:13px;height:13px}.tl-row{gap:7px;margin-top:8px}.tl-row button{min-height:44px;padding:6px 11px;font-size:16px}' +
    '.tl-row.tl-picks{margin-top:4px}.tl-picks button{min-height:39px;padding:4px 12px;font-size:14.5px}.tl-say{min-height:24px;margin-top:10px;font-size:17px}.tl-meter{height:26px;margin-top:8px}' +
    '.tl-strings{grid-template-columns:repeat(6,1fr);gap:7px;margin-top:7px}.tl-strings button{padding:11px 2px;font-size:16px}.tl-strings small{font-size:13px}}' +
    '@media print{.tl-chip,.tl-open{display:none!important}}';

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(hz, at, length, loud, shape) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = shape;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + length + 0.02);
    return o;
  }

  // ---------- מטרונום ----------
  var bpm = 90, beats = 4, parts = 1, part = 0, partBtns = [], clock = 0, next = 0, beat = 0, taps = [], chip, bpmEl, dots, goBtn, beatBtns = [];
  try {
    var kept = JSON.parse(localStorage.getItem('metronome')) || {};
    if (kept.bpm >= 30 && kept.bpm <= 240) bpm = Math.round(kept.bpm);
    if (kept.beats >= 2 && kept.beats <= 7) beats = Math.round(kept.beats);
    if (kept.parts >= 1 && kept.parts <= 4) parts = Math.round(kept.parts);
  } catch (e) { /* אין זיכרון במכשיר */ }

  function light(i) {
    if (!dots || !clock) return;
    Array.prototype.forEach.call(dots.children, function (d, n) { d.classList.toggle('on', n === i); });
  }
  // מתזמנים את הפעימות מראש לפי שעון הצליל, שמדויק בהרבה מהטיימר של הדפדפן.
  // כשהמסך ברקע הטיימר רץ רק פעם בשנייה, ולכן מתזמנים רחוק יותר.
  function tick() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + (document.hidden ? 1.3 : 0.12)) {
      if (part === 0) {
        tone(beat === 0 ? 1500 : 1000, next, 0.05, beat === 0 ? 0.6 : 0.35, 'square');
        setTimeout(light, Math.max(0, (next - ctx.currentTime) * 1000), beat);
      } else tone(700, next, 0.03, 0.14, 'square'); // חלוקה פנימית: חלש יותר
      part = (part + 1) % parts;
      if (part === 0) beat = (beat + 1) % beats;
      next += 60 / bpm / parts;
    }
  }
  function start() {
    audio();
    beat = part = 0;
    next = ctx.currentTime + 0.08;
    clock = setInterval(tick, 25);
    show();
  }
  function halt() {
    clearInterval(clock);
    clock = 0;
    show();
  }
  function setBpm(n) {
    bpm = Math.min(240, Math.max(30, Math.round(n)));
    show();
  }
  function tap() {
    var t = performance.now();
    if (taps.length && t - taps[taps.length - 1] > 2000) taps = [];
    taps.push(t);
    taps = taps.slice(-6);
    if (taps.length > 2) setBpm(60000 * (taps.length - 1) / (t - taps[0]));
  }
  function show() {
    try { localStorage.setItem('metronome', JSON.stringify({ bpm: bpm, beats: beats, parts: parts })); } catch (e) { /* אין זיכרון במכשיר */ }
    if (bpmEl) {
      bpmEl.firstChild.data = bpm;
      goBtn.textContent = clock ? '❚❚ עצור' : '▶ התחל';
      beatBtns.forEach(function (b) { b.classList.toggle('bt-on', b.beats === beats); b.setAttribute('aria-pressed', b.beats === beats); });
      partBtns.forEach(function (b, i) { b.classList.toggle('bt-on', i + 1 === parts); b.setAttribute('aria-pressed', i + 1 === parts); });
      if (dots.children.length !== beats) {
        dots.textContent = '';
        for (var i = 0; i < beats; i++) dots.appendChild(make('i'));
      }
      if (!clock) Array.prototype.forEach.call(dots.children, function (d) { d.classList.remove('on'); });
    }
    if (!chip) {
      chip = make('button', 'tl-chip');
      chip.addEventListener('click', halt);
      document.body.appendChild(chip);
    }
    chip.hidden = !clock || !!(page && !page.hidden);
    chip.textContent = '❚❚ עצור מטרונום · ' + bpm;
  }
  function button(text, onClick, cls) {
    var b = make('button', cls || '', text);
    b.addEventListener('click', onClick);
    return b;
  }
  function metronomeCard() {
    var card = make('section', 'tl-card'), speed = make('div', 'tl-row tl-speed'), count = make('div', 'tl-row tl-count'), go = make('div', 'tl-row tl-go');
    bpmEl = make('div', 'tl-big', String(bpm));
    bpmEl.appendChild(make('small', '', 'פעימות בדקה'));
    dots = make('div', 'tl-dots');
    speed.dir = 'ltr';
    [-5, -1, 1, 5].forEach(function (d) {
      var b = button((d > 0 ? '+' : '−') + Math.abs(d), function () { setBpm(bpm + d); });
      b.setAttribute('aria-label', (d > 0 ? 'מהר יותר ב-' : 'לאט יותר ב-') + Math.abs(d));
      speed.appendChild(b);
    });
    beatBtns = [2, 3, 4, 5, 6, 7].map(function (n) {
      var b = button(String(n), function () { beats = n; beat = part = 0; show(); });
      b.beats = n;
      b.setAttribute('aria-label', n + ' פעימות בתיבה');
      count.appendChild(b);
      return b;
    });
    var split = make('div', 'tl-row tl-split');
    partBtns = ['רבעים', 'שמיניות', 'טריולות', 'שש־עשריות'].map(function (name, i) {
      var b = button(name, function () { parts = i + 1; beat = part = 0; show(); });
      split.appendChild(b);
      return b;
    });
    goBtn = button('▶ התחל', function () { if (clock) halt(); else start(); }, 'bt-on');
    go.append(goBtn, button('👆 הקש קצב', tap));
    card.append(make('h3', '', '⏱ מטרונום'), bpmEl, dots, speed, go, make('p', '', 'כמה פעימות בתיבה:'), count, make('p', '', 'חלוקה של כל פעימה:'), split,
      make('p', '', 'אפשר לסגור את המסך ולנגן. המטרונום ימשיך עד שתעצור אותו.'));
    return card;
  }

  // ---------- כיוון כלי נגינה ----------
  var mic = null, listening = 0, lastNote = null, say, needle, tuner, micBtn, stringBtns = [], recent = [];
  function mark(i) { stringBtns.forEach(function (b, n) { b.classList.toggle('bt-on', n === i); }); }
  function playString(i) {
    stopMic(); // אחרת המיקרופון שומע את הרמקול
    audio();
    if (lastNote) try { lastNote.stop(); } catch (e) { /* כבר נגמר */ }
    // רמקול של טלפון כמעט לא משמיע צלילי בס, לכן שם משתמשים בגל עשיר יותר בצלילים עיליים
    lastNote = tone(STRINGS[i][2], ctx.currentTime, 3, STRINGS[i][2] < 120 ? 0.35 : 0.5, STRINGS[i][2] < 120 ? 'sawtooth' : 'triangle');
    mark(i);
    say.textContent = free(tuning) ? 'נגן את התו הזה, והשווה לצליל' : 'כוון את המיתר עד שהוא נשמע כמו הצליל הזה';
  }
  function stopMic() {
    clearInterval(listening);
    listening = 0;
    if (mic) mic.getTracks().forEach(function (t) { t.stop(); });
    mic = null;
    if (!micBtn) return;
    micBtn.textContent = '🎙 הפעל מיקרופון';
    tuner.classList.remove('tl-good');
    needle.style.left = '50%';
    say.textContent = '';
    mark(-1);
  }
  var asking = 0;
  function startMic() {
    var mine = ++asking;
    halt(); // פעימות המטרונום מפריעות לזיהוי
    audio();
    say.textContent = 'מבקש רשות להשתמש במיקרופון…';
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      if (page.hidden || mine !== asking) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      mic = stream;
      var ear = ctx.createAnalyser();
      ear.fftSize = 8192;
      var buf = new Float32Array(ear.fftSize);
      ctx.createMediaStreamSource(stream).connect(ear);
      micBtn.textContent = '❚❚ כבה מיקרופון';
      say.textContent = (free(tuning) ? 'נגן תו אחד ארוך' : 'נגן מיתר אחד');
      recent = [];
      listening = setInterval(function () {
        ear.getFloatTimeDomainData(buf);
        var all = free(tuning) ? [41, 1400] : STRINGS.map(function (x) { return x[2]; }), low = Math.min.apply(null, all);
        var hz = pitch(low < 90 ? buf : buf.subarray(4096), ctx.sampleRate, low, Math.max.apply(null, all));
        if (!hz) { recent = []; return; }
        recent = recent.concat(hz).slice(-5);
        if (recent.length < 3) return;
        result(recent.slice().sort(function (a, b) { return a - b; })[recent.length >> 1]); // החציון מסנן קפיצות
      }, 90);
    }, function (e) {
      if (mine !== asking) return;
      stopMic();
      say.textContent = e.name === 'NotAllowedError' ? 'אין רשות למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן, או לכוון לפי הצלילים שלמטה.'
        : 'לא נמצא מיקרופון. אפשר לכוון לפי הצלילים שלמטה.';
    });
  }
  function result(hz) {
    var n = nearest(hz), good = Math.abs(n.cents) <= 5;
    mark(n.at);
    needle.style.left = 50 + Math.max(-48, Math.min(48, n.cents)) + '%';
    tuner.classList.toggle('tl-good', good);
    var name = STRINGS[n.at][0] + ' (\u2066' + STRINGS[n.at][1] + '\u2069)';
    if (free(tuning)) say.textContent = name + ' · ' + Math.round(hz) + ' הרץ: ' + (good ? 'מכוון ✓' : n.cents < 0 ? 'נמוך מעט' : 'גבוה מעט');
    else say.textContent = 'מיתר ' + name + ': ' + (good ? 'מכוון ✓' : n.cents < 0 ? 'נמוך, להדק מעט' : 'גבוה, לשחרר מעט');
  }
  function tunerCard() {
    var box = make('div', 'tl-strings'), meter = make('div', 'tl-meter'), go = make('div', 'tl-row');
    // באפליקציית האנדרואיד אין עדיין הרשאת מיקרופון, ובטלוויזיה אין מיקרופון: שם מכוונים לפי הצלילים
    var canHear = !window.ChordsTvApp && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    tuner = make('section', 'tl-card tl-tuner');
    say = make('div', 'tl-say');
    say.setAttribute('role', 'status');
    needle = make('i');
    meter.dir = 'ltr';
    meter.appendChild(needle);
    var picks = make('div', 'tl-row tl-picks'), pickBtns = TUNINGS.map(function (t) {
      var b = button(t[1], function () {
        if (lastNote) try { lastNote.stop(); } catch (e) { /* כבר נגמר */ }
        choose(t);
        recent = [];
        try { localStorage.setItem('tunerFor', t[0]); } catch (e) { /* אין זיכרון במכשיר */ }
        draw();
      });
      b.style.setProperty('--c', FAMILY[t[0]]);
      picks.appendChild(b);
      return b;
    });
    function draw() {
      pickBtns.forEach(function (b, i) { b.classList.toggle('bt-on', TUNINGS[i] === tuning); b.setAttribute('aria-pressed', TUNINGS[i] === tuning); });
      box.textContent = '';
      box.classList.toggle('tl-notes', free(tuning));
      tuner.classList.remove('tl-good');
      needle.style.left = '50%';
      say.textContent = mic ? (free(tuning) ? 'נגן תו אחד ארוך' : 'נגן מיתר אחד') : '';
      stringBtns = STRINGS.map(function (s, i) {
        var b = button(s[0], function () { playString(i); }), small = make('small', '', s[1]);
        small.dir = 'ltr';
        b.style.setProperty('--c', RAINBOW[i % RAINBOW.length]);
        b.appendChild(small);
        box.appendChild(b);
        return b;
      });
    }
    draw();
    tuner.append(make('h3', '', '🎸 כיוון כלי נגינה'), picks);
    micBtn = null;
    if (canHear) {
      micBtn = button('🎙 הפעל מיקרופון', function () { asking++; if (mic) stopMic(); else startMic(); }, 'bt-on');
      go.appendChild(micBtn);
      tuner.append(go, meter);
    }
    tuner.append(say, box, make('p', '', 'לחיצה על מיתר או על תו משמיעה את הצליל שלו.' + (canHear ? ' הצליל מהמיקרופון נבדק רק במכשיר שלך, ולא נשמר.' : '')));
    return tuner;
  }

  // ---------- המסך והכפתורים ----------
  var from = '.menu-btn';
  function open(back) {
    from = back;
    if (!page) {
      page = make('div', 'bt tl-page');
      page.dir = 'rtl';
      var body = make('div', 'tl');
      body.append(metronomeCard(), tunerCard());
      page.append(window.ytParts.head('כלים לנגן', 'סגור', close), body);
      document.body.appendChild(page);
    }
    page.hidden = false;
    window.ytParts.setBehind(true);
    show();
    goBtn.focus({ preventScroll: true });
  }
  function close() {
    asking++;
    stopMic();
    if (lastNote) try { lastNote.stop(); } catch (e) { /* כבר נגמר */ }
    say.textContent = '';
    mark(-1);
    page.hidden = true;
    window.ytParts.setBehind(false);
    show();
    var focus = function () { var el = document.querySelector(from); if (el && page.hidden) el.focus({ preventScroll: true }); };
    focus();
    setTimeout(focus, 250); // קוד השלט עלול להזיז את הסימון רגע אחרי שהמסך נסגר
  }
  function addButtons() {
    var panel = document.querySelector('.menu-panel'), row = document.querySelector('.song-page .pills-top');
    var after = panel && panel.querySelector('.bt-open');
    if (after && !panel.querySelector('.tl-menu')) {
      var b = make('button', 'menu-item tl-menu'), label = make('span', 'menu-text', 'כלים לנגן');
      label.appendChild(make('small', '', 'מטרונום וכיוון לכל הלהקה'));
      b.append(make('span', 'menu-icon', '⏱'), label);
      b.addEventListener('click', function () { panel.querySelector('.menu-head button').click(); open('.menu-btn'); });
      after.after(b);
    }
    // ראשון בקוד ואחרון על המסך (order), כי צבעי התיבות ב-tv-layout.js נקבעים לפי הסדר מהסוף
    if (row && !row.querySelector('.tl-open')) row.prepend(button('⏱ מטרונום וכיוון', function () { open('.tl-open'); }, 'pill tl-open'));
  }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(addButtons).observe(document.documentElement, { childList: true, subtree: true });
  addButtons();
})();
