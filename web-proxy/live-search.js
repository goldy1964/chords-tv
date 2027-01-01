// חיפוש תוך כדי הקלדה: אחרי שמקלידים לפחות 2 אותיות ועוצרים לרגע,
// החיפוש מופעל לבד (בלי ללחוץ Enter), והסמן נשאר בתיבה כדי להמשיך להקליד.
(function () {
  var timer;
  document.addEventListener('input', function (e) {
    var box = e.target;
    if (!box.matches || !box.matches('form.search-pill input')) return;
    clearTimeout(timer);
    var text = box.value.trim();
    if (text.length < 2 || /^https?:/i.test(text)) return;
    timer = setTimeout(function () {
      if (box.value.trim() !== text || document.activeElement !== box) return;
      var form = box.closest('form');
      if (!form) return;
      // האתר "משחרר" את התיבה בזמן חיפוש. בחיפוש אוטומטי מונעים את זה.
      box.blur = function () {};
      try { form.requestSubmit(); } finally { delete box.blur; }
    }, 700);
  }, true);
})();
// התוצאות מ-Ultimate Guitar מגיעות ראשונות, וכמה שניות אחריהן Tab4U נכנס מעליהן והרשימה זזה.
// מי שלחץ בדיוק אז פתח שיר אחר. לכן לחצי שנייה אחרי שהרשימה זזה, נגיעה בשורה לא פותחת שיר.
(function () {
  var first = null, count = 0, movedAt = 0;
  function look() {
    var rows = document.querySelectorAll('.results-wrap .g-row'), top = rows[0];
    var name = top ? top.textContent : null;
    if (first && name && name !== first && rows.length > count) movedAt = Date.now();
    first = name;
    count = rows.length;
  }
  new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('click', function (e) {
    // detail 0 = שלט או מקלדת: שם הסימון עובר יחד עם השורה, ואין טעות
    if (!e.detail || Date.now() - movedAt > 500 || !e.target.closest || !e.target.closest('.results-wrap .g-row')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
})();
