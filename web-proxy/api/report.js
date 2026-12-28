// סיכום יומי של יומן האפליקציה, בשביל הדוח היומי במייל.
// GET /api/report            - סיכום של 24 השעות האחרונות, כטבלה בעברית (Markdown)
// GET /api/report?format=json - אותו סיכום כנתונים
// כולל טבלה נוספת: פירוט לפי דגם מכשיר (טלוויזיה / סטרימר)
// GET /api/report?hours=48    - חלון זמן אחר (עד 168 שעות)
import { hasStore, redis, ilDate, ilTime, dayKey } from '../lib/store.js';

const SLOW_MS = 500; // תגובה איטית יותר מזה נחשבת "איטית"

export function summarize(rows, fromMs) {
  const s = {
    lines: 0, sessions: 0, devices: new Set(), versions: new Set(), chrome: new Set(),
    keys: {}, screens: {}, slowSeen: new Set(), scroll: { n: 0, moved: 0, stalls: 0, ends: 0, bpm: {} }, errors: {}, stuck: {}, slow: [], times: [], first: null, last: null,
  };
  const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const row of rows) {
    const p = row.split('|');
    if (p.length < 4) continue;
    const t = Date.parse(p[0]);
    if (!(t >= fromMs)) continue;
    const ver = p[1], dev = p[2].split('@')[0];
    let text = p.slice(3).join('|').replace(/^\d\d:\d\d:\d\d(\.\d+)?\s+#\d+\s+/, '').trim();
    s.lines++;
    if (s.first === null || t < s.first) s.first = t;
    if (s.last === null || t > s.last) s.last = t;
    if (dev) s.devices.add(dev);
    let m;
    if ((m = text.match(/tv\.js (v\d+)/))) s.versions.add('tv.js ' + m[1]);
    if (ver) s.versions.add(ver);
    if ((m = text.match(/Chrome[\/ ](\d+)/))) s.chrome.add(m[1]);
    if (/^START\b/.test(text) || /=== debug ON ===/.test(text)) s.sessions++;
    const scr = (text.match(/screen[=:]\s*([a-z]+)/) || [])[1];
    // מקשים: KEY <שם> (פורמט חדש) או key: <שם> (פורמט ישן)
    const key = (text.match(/^KEY\s+(\S+)/) || text.match(/\bkey:\s*([^\s|]+)/) || [])[1];
    if (key && key !== '-') { inc(s.keys, key); if (scr) inc(s.screens, scr); }
    const ms = +((text.match(/\bms[=:]\s*(\d+)/) || [])[1] || NaN);
    if (ms >= 0) s.times.push(ms);
    // אותה תגובה איטית יכולה להופיע גם כשורת SLOW וגם כשורת KEY עם ms= - סופרים פעם אחת
    if ((m = text.match(/^SLOW\s+(\d+)\s*(.*)/))) { if (!s.slowSeen.has(t + ':' + m[1])) { s.slowSeen.add(t + ':' + m[1]); s.slow.push({ ms: +m[1], what: m[2].slice(0, 80) }); } }
    else if (ms >= SLOW_MS && !s.slowSeen.has(t + ':' + ms) && s.slowSeen.add(t + ':' + ms)) s.slow.push({ ms, what: (key ? 'מקש ' + key : '') + (scr ? ' במסך ' + (SCREEN_HE[scr] || scr) : '') });
    if ((m = text.match(/^ERR\s+(.*)/) || text.match(/\berror:\s*([^|]+)/))) inc(s.errors, m[1].trim().slice(0, 120));
    // גלילה אוטומטית: SCROLL y=<px> moved=<px> bpm=<n> max=<px> (נשלח כל 3 שניות כשהגלילה רצה)
    if ((m = text.match(/^SCROLL\b.*?\by=(-?\d+).*?\bmoved=(-?\d+)/))) {
      const bpm = (text.match(/\bbpm=(\d+)/) || [])[1], max = +((text.match(/\bmax=(\d+)/) || [])[1] || NaN);
      s.scroll.n++; s.scroll.moved += Math.abs(+m[2]);
      const atEnd = max >= 0 && +m[1] >= max - 5;
      if (+m[2] === 0 && !atEnd) s.scroll.stalls++;
      if (atEnd) s.scroll.ends++;
      if (bpm) inc(s.scroll.bpm, bpm);
    }
    if (/^STUCK\b/.test(text)) inc(s.stuck, ((text.match(/^STUCK\s+(\S+)/) || [])[1] || '?') + (scr ? ' במסך ' + (SCREEN_HE[scr] || scr) : ''));
  }
  const times = s.times.slice().sort((a, b) => a - b);
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  return {
    lines: s.lines,
    sessions: s.sessions,
    devices: s.devices.size || (s.lines ? 1 : 0),
    versions: [...s.versions].sort(),
    chrome: [...s.chrome].sort(),
    first: s.first, last: s.last,
    keyPresses: Object.values(s.keys).reduce((a, b) => a + b, 0),
    topKeys: top(s.keys, 6),
    screens: top(s.screens, 6),
    errors: top(s.errors, 5), errorCount: Object.values(s.errors).reduce((a, b) => a + b, 0),
    stuck: top(s.stuck, 5), stuckCount: Object.values(s.stuck).reduce((a, b) => a + b, 0),
    scroll: { samples: s.scroll.n, minutes: Math.round(s.scroll.n * 3 / 6) / 10, moved: s.scroll.moved, stalls: s.scroll.stalls, ends: s.scroll.ends, bpm: top(s.scroll.bpm, 4) },
    slowCount: s.slow.length,
    slowest: s.slow.sort((a, b) => b.ms - a.ms).slice(0, 3),
    avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    medianMs: times.length ? times[Math.floor(times.length / 2)] : null,
    maxMs: times.length ? times[times.length - 1] : null,
  };
}

// דגם המכשיר של שורה: מהשדה model, או מתוך ה-UserAgent (Android ...; <דגם> Build/)
const uaModel = (text) => ((text.match(/Android [\d.]+; ([^;)]+?)(?: Build\/|\))/) || [])[1] || '').trim();
export function byModel(rows, fromMs) {
  const devModel = {};
  for (const row of rows) {
    const p = row.split('|'); if (p.length < 4) continue;
    const [dev, model] = p[2].split('@');
    const m = model || uaModel(p.slice(3).join('|'));
    if (m) devModel[dev || '?'] = m;
  }
  const groups = {};
  for (const row of rows) {
    const p = row.split('|'); if (p.length < 4) continue;
    const [dev, model] = p[2].split('@');
    const m = (model || devModel[dev || '?'] || 'דגם לא ידוע').replace(/\s{2,}/g, ', ');
    (groups[m] = groups[m] || []).push(row);
  }
  return Object.entries(groups).map(([model, g]) => ({ model, ...summarize(g, fromMs) }))
    .filter((x) => x.sessions || x.keyPresses || x.scroll.samples || x.errorCount).sort((a, b) => b.lines - a.lines);
}

const SCREEN_HE = { home: 'בית', results: 'תוצאות חיפוש', song: 'שיר', playlists: 'רשימות' };
const list = (pairs, f = (k) => k) => pairs.length ? pairs.map(([k, n]) => f(k) + ' (' + n + ')').join(', ') : '-';

export function toMarkdown(r, hours, models = []) {
  if (!r.lines) return '### אפליקציית האקורדים (טלוויזיה)\n\nלא הגיע יומן מהאפליקציה ב-' + hours + ' השעות האחרונות.\n';
  const when = ilTime(new Date(r.first)) + ' עד ' + ilTime(new Date(r.last));
  const rows = [
    ['פעילות', r.sessions + ' פתיחות, ' + r.keyPresses + ' לחיצות בשלט, ' + r.devices + ' מכשירים (' + when + ')'],
    ['גרסאות', (r.versions.join(', ') || '-') + (r.chrome.length ? ' | Chrome ' + r.chrome.join(', ') : '')],
    ['מסכים שהיו בשימוש', list(r.screens, (k) => SCREEN_HE[k] || k)],
    ['מקשים נפוצים', list(r.topKeys)],
    ['זמן תגובה', r.avgMs == null ? 'לא נמדד' : 'ממוצע ' + r.avgMs + ' מ"ש, חציון ' + r.medianMs + ', הכי איטי ' + r.maxMs],
    ['תגובות איטיות (מעל 0.5 שנ\')', r.slowCount ? r.slowCount + ': ' + r.slowest.map((x) => x.ms + ' מ"ש ' + x.what).join('; ') : 'אין'],
    ['גלילה אוטומטית', !r.scroll.samples ? 'לא הופעלה' : 'פעלה כ-' + r.scroll.minutes + ' דקות, זזה ' + r.scroll.moved + ' פיקסלים' +
      (r.scroll.bpm.length ? ', מהירויות (bpm): ' + list(r.scroll.bpm) : '') +
      ', נעצרה באמצע ' + r.scroll.stalls + ' פעמים' + (r.scroll.ends ? ', הגיעה לסוף השיר ' + r.scroll.ends + ' פעמים' : '')],
    ['תקיעות (לחיצה בלי תזוזה)', r.stuckCount ? r.stuckCount + ': ' + list(r.stuck) : 'אין'],
    ['שגיאות', r.errorCount ? r.errorCount + ': ' + list(r.errors) : 'אין'],
  ];
  return '### אפליקציית האקורדים (טלוויזיה)\n\n| נושא | מה קרה |\n|---|---|\n' +
    rows.map(([a, b]) => '| ' + a + ' | ' + String(b).replace(/\|/g, '/') + ' |').join('\n') + '\n' +
    (models.length ? '\n#### לפי דגם מכשיר\n\n| דגם | מכשירים | פתיחות | לחיצות | תגובה ממוצעת | איטיות | תקיעות | עצירות גלילה | שגיאות |\n|---|---|---|---|---|---|---|---|---|\n' +
      models.map((m) => '| ' + m.model.replace(/\|/g, '/') + ' | ' + m.devices + ' | ' + m.sessions + ' | ' + m.keyPresses + ' | ' +
        (m.avgMs == null ? '-' : m.avgMs + ' מ"ש') + ' | ' + m.slowCount + ' | ' + m.stuckCount + ' | ' + (m.scroll.samples ? m.scroll.stalls : '-') + ' | ' +
        (m.errorCount ? m.errorCount + ' (' + m.errors.map(([k]) => k.replace(/\|/g, '/').slice(0, 50)).join('; ') + ')' : 0) + ' |').join('\n') + '\n' : '');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const hours = Math.min(168, Math.max(1, +(req.query && req.query.hours) || 24));
  const now = Date.now(), from = now - hours * 3600e3;
  if (!hasStore) return res.status(503).send('log store not connected');
  const dates = [];
  for (let t = from; t < now + 3600e3; t += 12 * 3600e3) { const d = ilDate(new Date(Math.min(t, now))); if (!dates.includes(d)) dates.push(d); }
  const results = await redis(dates.map((d) => ['LRANGE', dayKey(d), 0, -1]));
  const rows = [].concat(...results.map((x) => x || []));
  const r = summarize(rows, from);
  const models = byModel(rows, from);
  if (req.query && req.query.format === 'json') return res.status(200).json({ hours, ...r, models });
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  return res.status(200).send(toMarkdown(r, hours, models));
}
