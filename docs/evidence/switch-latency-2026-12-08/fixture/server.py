import http.server, json, mimetypes, pathlib, re, sys
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parent
PACKAGE = pathlib.Path(sys.argv[1]).resolve()

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ('/', '/audit.html', '/c/audit-popup'):
            file = ROOT / 'audit.html'
        elif path in ('/audit-shim.js','/audit-host.js','/audit-instrument.js'):
            file = ROOT / path.lstrip('/')
        else:
            file = (PACKAGE / path.lstrip('/')).resolve()
            if not file.is_relative_to(PACKAGE):
                self.send_error(403); return
        if not file.is_file():
            self.send_error(404); return
        body = file.read_bytes()
        if file.name in ('center.html','panel.html'):
            text = body.decode('utf-8')
            text = re.sub(r'<script defer src="(?:config|client)\.js"></script>', '', text)
            text = text.replace('<script defer src="glyphs.js">', '<script defer src="audit-shim.js"></script><script defer src="glyphs.js">') if file.name=='center.html' else text.replace('<script defer src="routes.js">', '<script defer src="audit-shim.js"></script><script defer src="routes.js">')
            body = text.encode('utf-8')
        if file.name == 'frame.html':
            body = body.decode('utf-8').replace('<script defer src="frame.js">', '<script src="audit-shim.js"></script><script defer src="frame.js">').encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', (mimetypes.guess_type(file)[0] or 'application/octet-stream')+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        if urlsplit(self.path).path != '/audit-measure':
            self.send_error(404); return
        body=self.rfile.read(min(int(self.headers.get('Content-Length','0')),65536))
        record=json.loads(body)
        with (ROOT/'measurements.jsonl').open('a',encoding='utf-8') as out:
            out.write(json.dumps(record,ensure_ascii=False)+'\n')
        self.send_response(204);self.end_headers()
    def log_message(self,*args): pass

http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[2])),Handler).serve_forever()
