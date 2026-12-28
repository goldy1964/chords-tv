// כפתור "+ לפלייליסט" בכל שורה של תוצאות החיפוש, בלי להיכנס קודם לשיר.
// פותח את אותו חלון בחירת פלייליסט שיש במסך השיר (vi בקובץ הבנוי של האתר).

const CSS =
  '.g-row>button.g-add{flex:none;width:auto;flex-direction:column;justify-content:center;gap:0;padding:8px 10px;border-radius:0;background:var(--surface-2);color:var(--text);font-size:11px;line-height:1.3;border-inline-start:1px solid var(--bg);cursor:pointer}' +
  '.g-row>button.g-add .n{font-size:20px;font-weight:700;line-height:1}.g-row>button.g-add.on{color:#3ddc84}[data-theme=light] .g-row>button.g-add.on{color:#13713c}' +
  // החלון נפתח מתוך השורה, ועיצוב הכפתורים של התוצאות לא אמור לחול עליו
  '.results .sheet button{width:auto;display:block;text-align:center}.results .sheet .pl-new button{background:var(--accent);border-radius:10px;padding:0 14px}.results .sheet .icon-btn{width:40px;padding:0;border-radius:10px}';
export const ADD_SONG_HEAD = `<style>${CSS}</style>`;

// בטלוויזיה, כשהחלון נסגר הסימון חוזר לכפתור שממנו נפתח (__addBtn).
// ve = שורה אחת, e = השיר, a = הגרסה המומלצת שלו. se/ue/we של האתר: הפלייליסטים, שינוי שלהם, והודעה.
const PATCH = [
  ['return o?(0,O.jsxs)(O.Fragment,{children:[Ge,(0,O.jsx)(gr,', 'return window.__lists=[se,ue,we],o?(0,O.jsxs)(O.Fragment,{children:[Ge,(0,O.jsx)(gr,'],
  ['o=e.versions.length-1,s=[a.version?', 'o=e.versions.length-1,[P,Q]=(0,v.useState)(!1),R=window.__lists||[[]],S=R[0].some(e=>e.songs.some(e=>e.url===a.url)),s=[a.version?'],
  ['children:s.join(` · `)})]})]})}),o>0&&', 'children:s.join(` · `)})]})]})}),' +
    '(0,O.jsxs)(`button`,{type:`button`,className:S?`g-add on`:`g-add`,"aria-label":S?`${e.title}: בפלייליסט`:`הוסף לפלייליסט: ${e.title}`,onClick:e=>{window.__addBtn=e.currentTarget;Q(!0)},children:[' +
    '(0,O.jsx)(`span`,{className:`n`,children:S?`✓`:`+`}),(0,O.jsx)(`span`,{children:S?`בפלייליסט`:`לפלייליסט`})]}),' +
    'P&&(0,O.jsx)(vi,{song:{url:a.url,title:e.title,artist:e.artist},playlists:R[0],onChange:R[1],onClose:()=>{Q(!1);let e=window.__addBtn;document.documentElement.classList.contains(`tv-keys`)&&setTimeout(()=>e&&e.isConnected&&e.focus(),80)},onNotice:R[2]}),o>0&&'],
];
const once = (js, part) => js.split(part).length === 2;
// אם האתר המקורי השתנה והקטעים לא נמצאו - מחזיר את הקוד כמו שהוא.
export function patchAddSong(js) {
  if (PATCH.every(([from]) => once(js, from))) for (const [from, to] of PATCH) js = js.replace(from, () => to);
  return js;
}
