# Audit 4 · Club week and methodology links

`verify.py` fixes "now" with `window.FSC_NOW` (tests only) and runs the browser in Madrid time to prove the club week
(Monday to Sunday, America/Chicago) doesn't depend on the coach's clock. It covers: 15 Dec with only the 7 Dec session,
a future session, draft and example rows (Estado column), an empty age group, a missing exercise, a network failure,
Sunday, Sunday night in Lombard (already Monday in Madrid), Monday, a shared week link, methodology #guide-<age>-w<week>,
the remembered game format and the home shortcuts.
