// קריאת שמות שירים מצילום מסך של פלייליסט, בשביל "ייבוא רשימת שירים" (import-list.js).
// הקריאה נעשית כולה במכשיר, בעזרת Tesseract (תיקיית ocr): התמונה לא נשלחת לשום מקום.
// ב-Spotify כל שיר הוא שתי שורות: שם השיר בלבן (או בירוק, אם הוא מתנגן), ומתחתיו האמן באפור.
(function () {
  var WIDTH = 1080; // הרוחב שבו הזיהוי נבדק. צילום קטן מוגדל אליו.
  var HE = /[\u0590-\u05ff]/, loading;

  function engine() {
    if (loading) return loading;
    loading = new Promise(function (done, fail) {
      var s = document.createElement('script');
      s.src = '/ocr/tesseract.min.js';
      s.onload = done;
      s.onerror = function () { fail(new Error('load')); };
      document.head.appendChild(s);
    }).then(function () {
      return window.Tesseract.createWorker('heb+eng', 1, {
        workerPath: '/ocr/worker.min.js', corePath: '/ocr/core.wasm.js', langPath: location.origin + '/ocr', gzip: true, workerBlobURL: false,
      });
    });
    loading.catch(function () { loading = null; }); // בפעם הבאה מנסים שוב
    return loading;
  }

  // ---------- התמונה ----------
  function draw(file) {
    return createImageBitmap(file).then(function (img) {
      var k = Math.max(1, Math.min(3, WIDTH / img.width)), c = document.createElement('canvas');
      if (img.width > 2400) k = 2400 / img.width;
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      var g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, c.width, c.height);
      return { canvas: c, data: g.getImageData(0, 0, c.width, c.height) };
    });
  }
  // שחור על לבן, כמו דף מודפס. ב-Spotify הרקע כהה, ולכן הופכים.
  function print(pic) {
    var d = pic.data.data, sum = 0, n = 0, i;
    for (i = 0; i < d.length; i += 4 * 97) { sum += Math.max(d[i], d[i + 1], d[i + 2]); n++; }
    pic.dark = sum / n < 128;
    var out = new ImageData(pic.data.width, pic.data.height), o = out.data;
    for (i = 0; i < d.length; i += 4) {
      var v = Math.max(d[i], d[i + 1], d[i + 2]);
      if (pic.dark) v = 255 - v;
      v = v < 60 ? 0 : v > 200 ? 255 : (v - 60) * 255 / 140;
      o[i] = o[i + 1] = o[i + 2] = v;
      o[i + 3] = 255;
    }
    var c = document.createElement('canvas');
    c.width = out.width;
    c.height = out.height;
    c.getContext('2d').putImageData(out, 0, 0);
    return c;
  }
  // הצבע של הכתב במלבן: כמה הוא בולט על הרקע, והאם הוא צבעוני (הירוק של Spotify)
  function ink(pic, b) {
    var w = pic.data.width, d = pic.data.data, all = [];
    for (var y = b.y0; y < b.y1; y += 2) for (var x = b.x0; x < b.x1; x++) {
      var i = (y * w + x) * 4, hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]);
      all.push([pic.dark ? hi : 255 - lo, hi - lo]);
    }
    all.sort(function (p, q) { return q[0] - p[0]; });
    all = all.slice(0, Math.max(1, all.length * 0.06 | 0));
    var mid = all[all.length >> 1] || [0, 0];
    return { strong: mid[0], color: mid[1] > 90 };
  }

  // ---------- משורות לשירים ----------
  function box(words) {
    return words.reduce(function (b, w) {
      return { x0: Math.min(b.x0, w.x0), y0: Math.min(b.y0, w.y0), x1: Math.max(b.x1, w.x1), y1: Math.max(b.y1, w.y1) };
    }, { x0: 1e9, y0: 1e9, x1: 0, y1: 0 });
  }
  function lines(result, pic) {
    var out = [];
    (result.data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (p) { p.lines.forEach(function (l) {
      var words = l.words.slice(), text = /[\p{L}\p{N}]/u;
      while (words.length && !text.test(words[0].text)) words.shift(); // סימנים שנקראו מעטיפת האלבום
      while (words.length && !text.test(words[words.length - 1].text)) words.pop();
      words.forEach(function (w) { w.ink = ink(pic, w.bbox); });
      var plain = words.filter(function (w) { return !w.ink.color; });
      if (plain.length && plain.length < words.length) words = plain; // חץ ההורדה הירוק שליד האמן
      if (!words.length) return;
      var line = box(words.map(function (w) { return w.bbox; }));
      line.text = words.map(function (w) { return w.text; }).join(' ');
      line.ink = ink(pic, line);
      line.conf = l.confidence;
      out.push(line);
    }); }); });
    return out.sort(function (a, b) { return a.y0 - b.y0; });
  }
  // זוגות של שם ואמן, שכולם מתחילים באותו קו אנכי. כך נופלים השעון, התפריט והשיר שמתנגן למטה.
  function pairs(all, width) {
    var found = [];
    all.forEach(function (a) {
      var h = a.y1 - a.y0, best = null;
      all.forEach(function (b) {
        var gap = b.y0 - a.y1;
        if (b === a || gap < -h * 0.2 || gap > h * 1.3) return;
        if (Math.min(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1)) > width * 0.09) return;
        if (!a.ink.color && b.ink.strong > a.ink.strong - 25) return; // האמן חלש יותר מהשם
        if (!best || b.y0 < best.y0) best = b;
      });
      if (best) found.push({ title: a, artist: best });
    });
    var top = [];
    ['x0', 'x1'].forEach(function (side) {
      found.forEach(function (p) {
        var same = found.filter(function (q) { return Math.abs(q.title[side] - p.title[side]) < width * 0.013; });
        if (same.length > top.length) top = same;
      });
    });
    return top;
  }
  function clean(s) {
    return s.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}(]+|[^\p{L}\p{N})!?.'"׳״]+$/gu, '').trim();
  }
  function title(s) {
    var cut = /(\.{2,}|…)\W*$/.test(s);
    s = clean(s);
    if (cut) s = s.replace(/\s+[-–—]\s+[^-–—]*$/, '').replace(/[\s.…]+$/, ''); // "Bohemian Rhapsody - Remaste..."
    return s;
  }
  function artist(s) {
    return clean(clean(s).replace(/^E\s+(?=\S)|\s+E$/g, '').split(/[,،]/)[0]).replace(/[.…]+$/, '');
  }
  // קוראים שוב כל שורה בנפרד, בשפה שלה בלבד: כך מילה עברית לא הופכת לאותיות באנגלית
  function again(worker, page, rows, done) {
    var c = document.createElement('canvas'), list = [];
    c.getContext('2d', { willReadFrequently: true });
    rows.forEach(function (r) { list.push(r.title, r.artist); });
    list = list.filter(function (l) { return HE.test(l.text) || l.conf < 85 && /^[a-z]{1,6}$/i.test(l.text); }); // "ירח" נקרא לפעמים "nm"
    if (!list.length) return Promise.resolve();
    return worker.reinitialize('heb', 1).then(function () { return worker.setParameters({ tessedit_pageseg_mode: '7' }); }).then(function () {
      return list.reduce(function (p, l) {
        return p.then(function () {
          var pad = 14, k = 1, w = l.x1 - l.x0 + pad * 2, h = l.y1 - l.y0 + pad * 2, g;
          c.width = w * k;
          c.height = h * k;
          g = c.getContext('2d');
          g.fillStyle = '#fff';
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(page, l.x0 - 4, l.y0 - 6, w - pad * 2 + 8, h - pad * 2 + 12, (pad - 4) * k, (pad - 6) * k, (w - pad * 2 + 8) * k, (h - pad * 2 + 12) * k);
          return worker.recognize(c);
        }).then(function (r) {
          var t = r.data.text.trim();
          if (HE.test(t) && r.data.confidence >= l.conf - 12) l.text = spaces(t, c);
        });
      }, Promise.resolve());
    }).then(function () { return worker.reinitialize('heb+eng', 1); });
  }
  // רווח צר בין מילים נבלע לפעמים ("אניואתה"). מודדים את הרווחים בתמונה, ומשלימים כשמספר האותיות מתאים.
  function spaces(text, c) {
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, runs = [], start = -1, letters = text.replace(/\s/g, '');
    for (var x = 0; x <= c.width; x++) {
      var dark = false;
      for (var y = 0; x < c.width && y < c.height && !dark; y++) dark = d[(y * c.width + x) * 4] < 110;
      if (dark && start < 0) start = x;
      if (!dark && start >= 0) { runs.push([start, x]); start = -1; }
    }
    if (!/^[\u05d0-\u05ea]+$/.test(letters) || runs.length !== letters.length) return text;
    runs.reverse(); // מימין לשמאל, כמו הקריאה
    var gaps = runs.slice(1).map(function (r, i) { return runs[i][0] - r[1]; }), sorted = gaps.slice().sort(function (a, b) { return a - b; });
    var usual = sorted[sorted.length >> 1] || 0;
    return letters.split('').map(function (ch, i) { return (i && gaps[i - 1] > usual * 2.2 && gaps[i - 1] > c.height * 0.07 ? ' ' : '') + ch; }).join('');
  }
  // file: צילום אחד. מחזיר [{title, artist}] לפי הסדר במסך.
  function read(file) {
    return Promise.all([engine(), draw(file)]).then(function (got) {
      var worker = got[0], pic = got[1], page = print(pic), rows;
      return worker.setParameters({ tessedit_pageseg_mode: '11' }).then(function () {
        return worker.recognize(page, {}, { blocks: true, text: false });
      }).then(function (r) {
        rows = pairs(lines(r, pic), pic.data.width);
        return again(worker, page, rows);
      }).then(function () {
        return rows.map(function (r) { return { title: title(r.title.text), artist: artist(r.artist.text) }; }).filter(function (s) { return s.title; });
      });
    });
  }
  window.readScreenshot = read;
})();
