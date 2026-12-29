// שיר שלא נפתח: במקום השורה "האתר החזיר שגיאה 429", busy.js מציג הודעה ברורה עם "נסה שוב".
const PARTS = [
  ['async function Be(e,t){let n=++ze.current;', 'async function Be(e,t){let n=++ze.current,__url=e;'],
  ['s(r)}catch(e){p(e instanceof Error?e.message:String(e))}finally{d(null)}}async function Ve',
    's(r)}catch(e){if(n===ze.current&&window.__songFailed?.(e,__url,()=>Be(__url,t),t))return;p(e instanceof Error?e.message:String(e))}finally{d(null)}}async function Ve'],
];
// הכול או כלום: אם האתר המקורי השתנה, נשארת ההודעה המקורית
export function patchBusy(js) {
  let out = js;
  for (const [from, to] of PARTS) {
    if (out.split(from).length !== 2) return js;
    out = out.replace(from, () => to);
  }
  return out;
}
