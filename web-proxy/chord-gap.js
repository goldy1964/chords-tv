// שני אקורדים צמודים (למשל Am ואחריו E7 באמצע מילה) עלו זה על זה, והראשון נראה חתוך.
// האקורדים "צפים" מעל המילים ולא תופסים מקום, לכן מוסיפים רווח קטן במילים, רק במקום שבו יש חפיפה.
(function () {
  var GAP = 4, timer, busy = false;
  function all(s, root) { return Array.prototype.slice.call(root.querySelectorAll(s)); }

  function spread() {
    var page = document.querySelector('.song-page');
    if (!page) return;
    // קודם מנקים ומודדים הכול, ורק אז משנים: כך גם מכשיר חלש לא מחשב את הדף שוב ושוב
    all('.seg[data-gap]', page).forEach(function (s) { s.style.marginLeft = s.style.marginRight = ''; s.removeAttribute('data-gap'); });
    var fixes = [];
    all('.lyrics.with-chords', page).forEach(function (line) {
      var chords = all('.chord', line).map(function (c) { return { seg: c.closest('.seg'), r: c.getBoundingClientRect() }; })
        .filter(function (c) { return c.seg && c.r.width; }), mine = [];
      for (var i = 1; i < chords.length; i++) {
        var a = chords[i - 1], b = chords[i];
        if (a.seg === b.seg || Math.abs(a.r.top - b.r.top) > 4) continue; // שורה שנשברה לשתיים
        var right = b.r.left >= a.r.left; // באנגלית האקורד הבא מימין, ובעברית משמאל
        var miss = right ? a.r.right - b.r.left : b.r.right - a.r.left;
        if (miss > 0.5) mine.push({ seg: a.seg, side: right ? 'marginRight' : 'marginLeft', by: Math.ceil(miss + GAP) });
      }
      if (mine.length) fixes.push({ line: line, height: line.offsetHeight, list: mine });
    });
    fixes.forEach(function (f) {
      f.list.forEach(function (x) { x.seg.style[x.side] = x.by + 'px'; x.seg.setAttribute('data-gap', ''); });
    });
    // אם הרווח שבר את השורה לשתיים, החלוקה לעמודים משתנה. שם עדיף להשאיר כמו שהיה.
    fixes.filter(function (f) { return f.line.offsetHeight > f.height + 2; }).forEach(function (f) {
      f.list.forEach(function (x) { x.seg.style[x.side] = ''; x.seg.removeAttribute('data-gap'); });
    });
  }
  function soon() {
    if (busy) return;
    clearTimeout(timer);
    timer = setTimeout(function () { busy = true; try { spread(); } finally { busy = false; } }, 120);
  }
  // שיר חדש, טרנספוז, גופן וטורים: כולם משנים את הדף או את סגנון גוף השיר
  new MutationObserver(function (list) {
    if (list.some(function (m) { return m.type !== 'attributes' || (m.target.classList && m.target.classList.contains('song-body')); })) soon();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'class'] });
  window.addEventListener('resize', soon);
  soon();
})();
