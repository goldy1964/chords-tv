// מחברת קבועה ליומן: מאגר Upstash Redis (חינמי) שמחובר לפרויקט ב-Vercel.
// מדברים איתו ישירות דרך האינטרנט (REST), בלי ספריות נוספות.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const hasStore = !!(URL_ && TOKEN);

// כמה פקודות בבת אחת. מחזיר את התשובות לפי הסדר.
export async function redis(commands) {
  if (!hasStore) throw new Error('no store configured');
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('store HTTP ' + r.status);
  const out = await r.json();
  return out.map((x) => (x.error ? null : x.result));
}
// אותו דבר, אבל תקלה בפקודה היא שגיאה ולא תשובה ריקה. לחשבונות: אסור לבלבל "תקלה" עם "אין מידע".
export async function redisStrict(commands) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error('store HTTP ' + r.status);
  return (await r.json()).map((x) => {
    if (x.error) throw new Error('store: ' + x.error);
    return x.result;
  });
}

// התאריך בישראל (YYYY-MM-DD) של רגע מסוים
export function ilDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function ilTime(d) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}
export const dayKey = (date) => 'chordslog:' + date;
export const KEEP_SECONDS = 8 * 24 * 3600; // שומרים 8 ימים ואז נמחק לבד
