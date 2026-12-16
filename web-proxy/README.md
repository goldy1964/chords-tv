# אתר האקורדים + שרת מתווך (Vercel)

- `/api/proxy?url=...&ua=...` מביא דף מ-Tab4U או מ-Ultimate Guitar ומחזיר אותו לאתר.
- כל שאר הכתובות מציגות את האתר המקורי (chords-app-db8b6.web.app), כשבקוד שלו הכתובת של השרת המתווך הישן מוחלפת ב-`/api/proxy`.

נבנה כי מאז 16.12.2026 Tab4U ו-Ultimate Guitar חוסמים את כל השרתים של Cloudflare Workers, ובהם השרת המתווך הישן.
