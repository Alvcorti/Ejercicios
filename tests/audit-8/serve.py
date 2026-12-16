# A static server that answers like GitHub Pages does for this site, so cold- and warm-cache measurements are realistic:
# files under /Ejercicios/, Cache-Control: max-age=600, ETag + 304, gzip for text files.
# Usage: python3 tests/audit-8/serve.py <site folder> <port>
import sys, os, gzip, hashlib, mimetypes, email.utils
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8765
PREFIX = "/Ejercicios/"
TEXT = (".html", ".css", ".js", ".json", ".svg", ".txt", ".md", ".csv")

LOG = os.environ.get("SERVE_LOG")
class H(BaseHTTPRequestHandler):
    def log_message(self, fmt, *a):
        if LOG:
            with open(LOG, "a") as fh: fh.write(self.path + " " + str(a[1] if len(a) > 1 else "") + "\n")
    def do_GET(self, head=False):
        path = unquote(urlparse(self.path).path)
        if not path.startswith(PREFIX):
            self.send_error(404); return
        rel = path[len(PREFIX):] or "index.html"
        f = os.path.normpath(os.path.join(ROOT, rel))
        if os.path.isdir(f): f = os.path.join(f, "index.html")
        if not f.startswith(ROOT) or not os.path.isfile(f):
            self.send_error(404); return
        st = os.stat(f)
        etag = '"%s"' % hashlib.md5(f"{st.st_mtime_ns}-{st.st_size}".encode()).hexdigest()[:16]
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304); self.send_header("ETag", etag); self.send_header("Cache-Control", "max-age=600"); self.end_headers(); return
        data = open(f, "rb").read()
        ctype = mimetypes.guess_type(f)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"): ctype += "; charset=utf-8"
        gz = f.endswith(TEXT) and "gzip" in (self.headers.get("Accept-Encoding") or "")
        if gz: data = gzip.compress(data, 6)
        self.send_response(200)
        self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "max-age=600"); self.send_header("ETag", etag)
        self.send_header("Last-Modified", email.utils.formatdate(st.st_mtime, usegmt=True))
        if gz: self.send_header("Content-Encoding", "gzip"); self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if not head: self.wfile.write(data)
    def do_HEAD(self): self.do_GET(head=True)

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
