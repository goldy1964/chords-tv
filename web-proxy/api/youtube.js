// חיפוש ליווי (Backing Track) ביוטיוב: /api/youtube?q=<מילות חיפוש>
// מביא את דף התוצאות של יוטיוב ומחזיר רק את מה שהלשונית צריכה: שם, אורך, ערוץ ותמונה.

const text = (t) => (t ? t.simpleText || (t.runs || []).map((r) => r.text).join('') : '');

function collect(node, out) {
  if (!node || typeof node !== 'object') return;
  const v = node.videoRenderer;
  // בלי אורך = שידור חי, שלא מתאים לנגינה
  if (v && v.videoId && v.lengthText) {
    out.push({
      id: v.videoId, title: text(v.title), length: text(v.lengthText), channel: text(v.ownerText),
      views: Number(text(v.viewCountText).replace(/\D/g, '')), // מספר הצפיות, לדירוג גרסאות הקריוקי
    });
    return;
  }
  for (const key of Object.keys(node)) collect(node[key], out);
}

export function parseResults(html) {
  const m = html.match(/ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s);
  if (!m) return null;
  const found = [];
  collect(JSON.parse(m[1]), found);
  const ids = new Set();
  return found.filter((v) => !ids.has(v.id) && ids.add(v.id)).slice(0, 24);
}

export default async function handler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 120);
  if (!q) return res.status(400).json({ error: 'missing q' });
  // יוטיוב לא עונה מדי פעם, ובניסיון נוסף עונה. לכן מנסים עד 3 פעמים, 3 שניות לכל היותר בכל פעם.
  let error;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch('https://www.youtube.com/results?hl=en&search_query=' + encodeURIComponent(q), {
        signal: AbortSignal.timeout(3000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
          'Accept-Language': 'en',
        },
      });
      const items = r.ok ? parseResults(await r.text()) : null;
      if (items) {
        res.setHeader('Cache-Control', 'public, s-maxage=21600');
        return res.status(200).json({ items });
      }
      error = 'youtube answered ' + r.status;
    } catch (e) {
      error = e.message;
    }
  }
  return res.status(502).json({ error });
}
