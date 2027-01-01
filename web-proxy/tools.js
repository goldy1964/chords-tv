// כלים לנגן: מטרונום וכיוון גיטרה. נפתח מהתפריט הצדדי ומכפתור במסך השיר.
// נשען על backing-track.js (מסך מלא), שנטען לפניו. המטרונום ממשיך גם כשהמסך סגור, עם כפתור עצירה צף.
// הצליל מהמיקרופון נבדק במכשיר עצמו בלבד: לא מוקלט, לא נשמר ולא נשלח.
(function () {
  // ---------- זיהוי גובה הצליל ----------
  var STRINGS = [['מי עבה', 'E2', 82.41], ['לה', 'A2', 110], ['רה', 'D3', 146.83], ['סול', 'G3', 196], ['סי', 'B3', 246.94], ['מי דק', 'E4', 329.63]];
  // שיטת McLeod: משווים את הגל לעצמו בהזזות שונות, וההזזה הראשונה שבה הוא חוזר על עצמו היא המחזור
  function pitch(buf, rate) {
    var n = buf.length, sum = 0, i, lag;
    for (i = 0; i < n; i++) sum += buf[i] * buf[i];
    if (Math.sqrt(sum / n) < 0.006) return 0; // שקט
    var max = Math.min(Math.floor(rate / 60), n >> 1), min = Math.floor(rate / 500), score = new Float32Array(max + 1);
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
    var best = null;
    STRINGS.forEach(function (s, i) {
      var cents = 1200 * Math.log2(hz / s[2]);
      if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { at: i, cents: cents };
    });
    return best;
  }

  window.__tools = { pitch: pitch, nearest: nearest };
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
    '.tl-strings{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}' +
    '.tl-strings button{padding:9px 4px;border:1px solid var(--pill-border);border-radius:12px;background:var(--surface-2);font-size:16px}' +
    '.tl-strings small{display:block;color:var(--muted);font-size:13px}.tl-strings .bt-on small{color:inherit}' +
    '.tl-chip{position:fixed;z-index:30;left:14px;bottom:calc(14px + env(safe-area-inset-bottom));padding:11px 18px;border:0;border-radius:999px;' +
    'background:#ffb340;color:#141414;font:700 15px system-ui,sans-serif;box-shadow:0 3px 12px #0008;cursor:pointer}.tl-chip[hidden]{display:none}' +
    '.pills-top>.pill.tl-open{order:1;--c:#8fd16a}' +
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
  var bpm = 90, beats = 4, clock = 0, next = 0, beat = 0, taps = [], chip, bpmEl, dots, goBtn, beatBtns = [];
  try {
    var kept = JSON.parse(localStorage.getItem('metronome')) || {};
    if (kept.bpm >= 30 && kept.bpm <= 240) bpm = Math.round(kept.bpm);
    if ([2, 3, 4, 6].indexOf(kept.beats) >= 0) beats = kept.beats;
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
      tone(beat === 0 ? 1500 : 1000, next, 0.05, beat === 0 ? 0.6 : 0.35, 'square');
      setTimeout(light, Math.max(0, (next - ctx.currentTime) * 1000), beat);
      beat = (beat + 1) % beats;
      next += 60 / bpm;
    }
  }
  function start() {
    audio();
    beat = 0;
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
    try { localStorage.setItem('metronome', JSON.stringify({ bpm: bpm, beats: beats })); } catch (e) { /* אין זיכרון במכשיר */ }
    if (bpmEl) {
      bpmEl.firstChild.data = bpm;
      goBtn.textContent = clock ? '❚❚ עצור' : '▶ התחל';
      beatBtns.forEach(function (b) { b.classList.toggle('bt-on', b.beats === beats); b.setAttribute('aria-pressed', b.beats === beats); });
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
    var card = make('section', 'tl-card'), speed = make('div', 'tl-row'), count = make('div', 'tl-row'), go = make('div', 'tl-row');
    bpmEl = make('div', 'tl-big', String(bpm));
    bpmEl.appendChild(make('small', '', 'פעימות בדקה'));
    dots = make('div', 'tl-dots');
    speed.dir = 'ltr';
    [-5, -1, 1, 5].forEach(function (d) {
      var b = button((d > 0 ? '+' : '−') + Math.abs(d), function () { setBpm(bpm + d); });
      b.setAttribute('aria-label', (d > 0 ? 'מהר יותר ב-' : 'לאט יותר ב-') + Math.abs(d));
      speed.appendChild(b);
    });
    beatBtns = [2, 3, 4, 6].map(function (n) {
      var b = button(String(n), function () { beats = n; beat = 0; show(); });
      b.beats = n;
      b.setAttribute('aria-label', n + ' פעימות בתיבה');
      count.appendChild(b);
      return b;
    });
    goBtn = button('▶ התחל', function () { if (clock) halt(); else start(); }, 'bt-on');
    go.append(goBtn, button('👆 הקש קצב', tap));
    card.append(make('h3', '', '⏱ מטרונום'), bpmEl, dots, speed, go, make('p', '', 'כמה פעימות בתיבה:'), count,
      make('p', '', 'אפשר לסגור את המסך ולנגן. המטרונום ימשיך עד שתעצור אותו.'));
    return card;
  }

  // ---------- כיוון גיטרה ----------
  var mic = null, listening = 0, lastNote = null, say, needle, tuner, micBtn, stringBtns = [], recent = [];
  function mark(i) { stringBtns.forEach(function (b, n) { b.classList.toggle('bt-on', n === i); }); }
  function playString(i) {
    stopMic(); // אחרת המיקרופון שומע את הרמקול
    audio();
    if (lastNote) try { lastNote.stop(); } catch (e) { /* כבר נגמר */ }
    lastNote = tone(STRINGS[i][2], ctx.currentTime, 3, 0.5, 'triangle');
    mark(i);
    say.textContent = 'כוון את המיתר עד שהוא נשמע כמו הצליל הזה';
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
      ear.fftSize = 4096;
      var buf = new Float32Array(ear.fftSize);
      ctx.createMediaStreamSource(stream).connect(ear);
      micBtn.textContent = '❚❚ כבה מיקרופון';
      say.textContent = 'נגן מיתר אחד';
      recent = [];
      listening = setInterval(function () {
        ear.getFloatTimeDomainData(buf);
        var hz = pitch(buf, ctx.sampleRate);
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
    say.textContent = 'מיתר ' + STRINGS[n.at][0] + ': ' + (good ? 'מכוון ✓' : n.cents < 0 ? 'נמוך, להדק מעט' : 'גבוה, לשחרר מעט');
  }
  function tunerCard() {
    var strings = make('div', 'tl-strings'), meter = make('div', 'tl-meter'), go = make('div', 'tl-row');
    // באפליקציית האנדרואיד אין עדיין הרשאת מיקרופון, ובטלוויזיה אין מיקרופון: שם מכוונים לפי הצלילים
    var canHear = !window.ChordsTvApp && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    tuner = make('section', 'tl-card');
    say = make('div', 'tl-say');
    say.setAttribute('role', 'status');
    needle = make('i');
    meter.dir = 'ltr';
    meter.appendChild(needle);
    stringBtns = STRINGS.map(function (s, i) {
      var b = button(s[0], function () { playString(i); });
      var small = make('small', '', s[1]);
      small.dir = 'ltr';
      b.appendChild(small);
      strings.appendChild(b);
      return b;
    });
    tuner.append(make('h3', '', '🎸 כיוון גיטרה'));
    micBtn = null;
    if (canHear) {
      micBtn = button('🎙 הפעל מיקרופון', function () { asking++; if (mic) stopMic(); else startMic(); }, 'bt-on');
      go.appendChild(micBtn);
      tuner.append(go, meter);
    }
    tuner.append(say, strings, make('p', '', 'לחיצה על מיתר משמיעה את הצליל שלו.' + (canHear ? ' הצליל מהמיקרופון נבדק רק במכשיר שלך, ולא נשמר.' : '')));
    return tuner;
  }

  // ---------- המסך והכפתורים ----------
  var from = '.menu-btn';
  function open(back) {
    from = back;
    if (!page) {
      page = make('div', 'bt');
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
      label.appendChild(make('small', '', 'מטרונום וכיוון גיטרה'));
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
