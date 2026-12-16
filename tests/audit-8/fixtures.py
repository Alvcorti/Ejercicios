# Data for the performance measurements: the real library snapshot (75 rows, 54 visible, real image files)
# and one published U11-U12 session for the current club week. Google is mocked; nothing is read from or written to the sheet.
import csv, io, datetime
import real_snapshot as RS

def _csv(h, rows):
    o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([h] + rows); return o.getvalue()

EJ_CSV = RS.csv_text()
today = datetime.date(2026, 12, 16)
monday = today - datetime.timedelta(days=today.weekday())
SE_H = ["Edad", "Semana", "Fecha inicio", "Título", "Objetivo", "Ejercicio 1", "Ejercicio 2", "Ejercicio 3", "Ejercicio 4", "Ejercicio 5", "Notas", "Visible"]
SE_CSV = _csv(SE_H, [["U11-U12", "3", monday.isoformat(), "Building out from the back", "Build-up",
                      "Rondo 4v2", "Positional Rondo", "3v2 Build Up", "5v5 +2 Possession Game", "", "", "Sí"]])

def tab_of(url):
    from urllib.parse import urlparse, parse_qs
    return (parse_qs(urlparse(url).query).get("sheet") or [""])[0]

def body_for(url):
    t = tab_of(url)
    if t == "Sesiones": return SE_CSV
    return EJ_CSV          # like gviz: a tab that isn't in the fixture answers with the first tab (Ejercicios)

def route(page, delay_ms=0):
    page.route("**/fonts.g*/**", lambda r: r.abort())
    def h(r):
        if delay_ms: page.wait_for_timeout(delay_ms)
        r.fulfill(status=200, content_type="text/csv; charset=utf-8", body=body_for(r.request.url))
    page.route("**/docs.google.com/**", h)
