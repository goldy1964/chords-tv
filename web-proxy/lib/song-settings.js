// פותח לקוד שב-song-settings.js דלתות במסך השיר של האתר: לתת לשיר את ההגדרות ששמורות לו כשהוא נפתח,
// ולדעת על כל שינוי שלהן. בלי זה האתר שוכח את הטרנספוז, הגופן והגרסה כשיוצאים מהשיר.
const saved = (name, value) => `(window.__songSet?.(e.url,\`${name}\`)??${value})`;
const PARTS = [
  // ערכי הפתיחה של מסך השיר
  ['[g,_]=(0,v.useState)(()=>ar(h))', `[g,_]=(0,v.useState)(()=>${saved('key', 'ar(h)')})`],
  ['[ee,x]=(0,v.useState)(18)', `[ee,x]=(0,v.useState)(()=>${saved('font', '18')})`],
  ['let e=Number(localStorage.getItem(`pageCols`));', 'let e=Number(window.__songSet?.(__url,`cols`)??localStorage.getItem(`pageCols`));'],
  ['return Number(localStorage.getItem(`pageFontAdj`))||0', `return Number(${saved('adj', 'localStorage.getItem(`pageFontAdj`)')})||0`],
  ['(0,v.useState)(()=>ir(`expandRepeats`))', `(0,v.useState)(()=>${saved('repeats', 'ir(`expandRepeats`)')})`],
  ['(0,v.useState)(()=>ir(`showInferred`))', `(0,v.useState)(()=>${saved('inferred', 'ir(`showInferred`)')})`],
  // בתוך הפונקציה של הטורים השם e כבר תפוס, לכן שומרים את הכתובת בשם אחר
  ['h=e.capo??0,[g,_]=', 'h=e.capo??0,__url=e.url,[g,_]='],
  // כל שינוי. מי שעוקב אחרי ג'אם של מישהו אחר (p) מקבל את הסולם של המוביל, ולא שומרים אותו כשלו.
  ['(0,v.useEffect)(()=>{Te&&en(', '(0,v.useEffect)(()=>{p||window.__keepSong?.(e.url,{key:g,font:ee,cols:T,adj:le,repeats:he,inferred:_e},ar(h),_)},[e.url,p,g,ee,T,le,he,_e]);(0,v.useEffect)(()=>{Te&&en('],
  // איזה שיר מאיזה פלייליסט מתנגן, ואיזו גרסה שלו נבחרה
  ['Ke=_e?se.find(', 'Ke=(window.__openSong=Be,window.__playing=_e)?se.find('],
  ['ve({id:e,index:t}),await Be(n.url)', 've({id:e,index:t}),await Be(window.__songVersion?.(e,t)||n.url)'],
  ['c&&Re(c,e),s(t)}', 'c&&Re(c,e),window.__pickVersion?.(e),s(t)}'],
  // שיר שמוסיפים לפלייליסט נכנס אליו עם ההגדרות שכבר נבחרו בו
  ['song:{url:o.url,title:o.title,artist:o.artist}', 'song:{url:o.url,title:o.title,artist:o.artist,...window.__songNow?.(o.url)}'],
];

// הכול או כלום: אם האתר המקורי השתנה וקטע אחד לא נמצא, הקוד נשאר כמו שהוא
export function patchSongSettings(js) {
  let out = js;
  for (const [from, to] of PARTS) {
    if (out.split(from).length !== 2) return js;
    out = out.replace(from, () => to);
  }
  return out;
}
