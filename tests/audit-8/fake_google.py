# Stand-in for docs.google.com (and Google Fonts) over HTTPS, so measurements can run with the browser's normal HTTP cache.
# (Playwright's page.route turns the HTTP cache off, which would hide repeated downloads between pages.)
# Chromium is pointed here with --host-resolver-rules; see measure.py. Data: tests/audit-8/fixtures.py.
# Usage: python3 tests/audit-8/fake_google.py <port> <log file>
import sys, os, ssl, subprocess, tempfile
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fixtures as FX

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8443
LOG = sys.argv[2] if len(sys.argv) > 2 else None

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        if LOG:
            with open(LOG, "a") as fh: fh.write(host + self.path + "\n")
        if host == "docs.google.com" and "/gviz/tq" in self.path:
            body, ctype = FX.body_for("https://docs.google.com" + self.path).encode(), "text/csv; charset=utf-8"
        elif host.startswith("fonts."):
            body, ctype = b"", "text/css; charset=utf-8"
        else:
            self.send_response(404); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); return
        self.send_response(200)
        self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
        self.end_headers(); self.wfile.write(body)

if __name__ == "__main__":
    d = tempfile.mkdtemp()
    key, crt = os.path.join(d, "k.pem"), os.path.join(d, "c.pem")
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", crt, "-days", "2",
                    "-subj", "/CN=docs.google.com", "-addext", "subjectAltName=DNS:docs.google.com,DNS:fonts.googleapis.com,DNS:fonts.gstatic.com"],
                   check=True, capture_output=True)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(crt, key)
    srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
    srv.serve_forever()
