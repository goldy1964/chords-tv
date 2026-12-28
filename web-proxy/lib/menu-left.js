// חץ שמאלה בשלט (או במקלדת) סוגר את התפריט הצדדי, בלי לעלות עד ה-✕.
// התפריט נפתח מצד ימין, ולכן שמאלה = חזרה אל הדף.
// הפונקציה נשלחת כטקסט לדף, לכן היא לא משתמשת בשום דבר מחוץ לה.
function menuLeft() {
  let closedAt = 0;
  // נרשמים לפני קוד השלט (tv.js), שנטען אחרי הדף ומעביר לכאן כל חץ כאירוע מקלדת רגיל.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft') return;
    const panel = document.querySelector('.menu-layer.open .menu-panel');
    if (panel) {
      panel.querySelector('.menu-head button').click();
      // הסימון חוזר לכפתור התפריט, ומשם ממשיכים בחיצים כרגיל
      const button = document.querySelector('.menu-btn');
      if (button) button.focus({ preventScroll: true });
      closedAt = Date.now();
    } else if (Date.now() - closedAt > 400) return; // החזקה ארוכה של החץ רק סוגרת, ולא ממשיכה לזוז בדף
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}

export const MENU_LEFT = `<script>try{(${menuLeft})()}catch(e){}</script>`;
