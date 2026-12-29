// שמות השירים מפלייליסט ציבורי ב-YouTube, בשביל "ייבוא רשימת שירים": /api/playlist?list=<מזהה הפלייליסט>
// משתמש בשירות הרשמי של YouTube. המפתח שמור ב-Vercel (YOUTUBE_KEY), ולכן אף נגן לא צריך להתחבר.
const API = 'https://www.googleapis.com/youtube/v3/';

async function get(path, fields) {
  const r = await fetch(API + path + '?' + new URLSearchParams({ ...fields, key: process.env.YOUTUBE_KEY }), { signal: AbortSignal.timeout(8000) });
  if (!r.ok) {
    // פלייליסט פרטי, מחוק או קישור משובש. כל שאר השגיאות (מפתח, מכסה יומית) הן תקלה אצלנו.
    const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason || '';
    if (/^playlist(NotFound|ItemsNotAccessible|Forbidden)$|^invalid$/.test(why) || r.status === 404) return null;
    throw new Error('youtube answered ' + r.status + ' ' + why);
  }
  return r.json();
}

export default async function handler(req, res) {
  const id = String(req.query.list || '');
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(id)) return res.status(400).json({ error: 'bad list' });
  if (!process.env.YOUTUBE_KEY) return res.status(503).json({ error: 'no key' });
  try {
    const items = { part: 'snippet', playlistId: id, maxResults: 50 };
    const [about, first] = await Promise.all([get('playlists', { part: 'snippet', id }), get('playlistItems', items)]);
    if (!first) return res.status(404).json({ error: 'not found' });
    // עד 100 שירים, כמו בכל ייבוא
    const second = first.nextPageToken ? await get('playlistItems', { ...items, pageToken: first.nextPageToken }) : null;
    const songs = [...first.items, ...(second ? second.items : [])].map((x) => x.snippet)
      .filter((s) => s.videoOwnerChannelTitle) // בלי סרטונים שנמחקו או הוסתרו
      .map((s) => ({ title: s.title, channel: s.videoOwnerChannelTitle }))
      .filter((s, i, all) => all.findIndex((x) => x.title === s.title) === i); // ב"מיקס" של YouTube הרשימה חוזרת על עצמה
    res.setHeader('Cache-Control', 'public, s-maxage=600');
    return res.status(200).json({ name: about?.items?.[0]?.snippet.title || '', songs, total: first.pageInfo.totalResults });
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
