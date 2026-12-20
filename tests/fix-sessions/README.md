# Block 2 (P0) · Templates and examples never reach coaches

Audit of 18 Dec 2026: the only weekly session was the template "EXAMPLE · Building out from the back" (U11-U12,
2026-12-07). The sheet has no Estado column, so the reader took it as published: it was shown as the latest session and
printed with its internal note.

Sheet (done at Alvaro's request on 20 Dec 2026): Sesiones row 2 (U11-U12 · 2026-12-07 · "EXAMPLE · Building out from
the back"), Visible: Sí → No. Nothing else changed.

Code:
- sheet.js `sessionRow`: one reader for the Sesiones tab (Sessions and the content check). A row is shown only if it is
  Visible, Estado doesn't say draft/borrador/example/ejemplo (empty = published, as in older sheets), its title doesn't
  start with the reserved "EXAMPLE ·" / "EJEMPLO ·" prefix (also with : - – — | •), and it has a date and exercises.
- sessions.js uses it, so a template never reaches the home link, the week, the picker, a direct link or the PDF.
  A direct link to a session that isn't shown names only its week ("isn't available") and shows this week's or the
  latest published session instead.
- content-check: new section "Weekly sessions: what coaches see" (each row, shown or not, and why); unknown Estado
  values and missing exercises in sessions coaches see count as incidents; privacy warning about the public CSV.
- README: how the Sesiones tab works, how to keep templates (Estado = Example), how to check before publishing.

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 check_sessions.py main` reproduces the audit on the published code (14 fails on 20 Dec 2026).
- `python3 check_sessions.py` checks the fix (50 checks): template only (Visible Sí and No), template + earlier week,
  template + this week, Estado values and titles with the words elsewhere, a published session that lost an exercise,
  Print and Ctrl/Cmd+P while switching between the week and an own plan, and the content check.

"Today" is fixed at 2026-12-16 (window.FSC_NOW). The library is the real one (lib.json, 18 Dec); the Sesiones rows are
fictitious. Nothing is written to the sheet.

Revert: `git revert <commit>` (sheet.js, sessions.js, content-check.js, the ?v= numbers in sessions.html and
content-check.html, README.md and this folder). The sheet change is undone by setting Visible back to Sí in row 2.
