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
