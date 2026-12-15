# Audit 1 · Printing and builder state (sessions)

Tests use fixed test data (`fixtures.py`), so they don't depend on the Google Sheet.

1. Serve the parent of the repo so the site is at `/Ejercicios/`:
   `mkdir -p /tmp/srv && ln -sfn "$PWD" /tmp/srv/Ejercicios && (cd /tmp/srv && python3 -m http.server 8765 &)`
2. `pip install playwright && playwright install chromium` (needs `pdftotext` from poppler).
3. `python3 tests/audit-1/repro.py` shows the old bugs (run it on `main` before the fix).
4. `python3 tests/audit-1/verify.py` and `python3 tests/audit-1/btn.py` check the fix on desktop (1440), tablet (768) and mobile (390).

Cmd/Ctrl+P is simulated with the browser's `beforeprint` event, which is what the browser fires before printing.
