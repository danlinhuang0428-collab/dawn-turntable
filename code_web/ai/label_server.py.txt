"""本地标注工具：python label_server.py，然后浏览器打开 http://localhost:8765

标注结果实时写进 data/labels.csv（file,label），关掉再开会接着上次的进度。
label：1 = 有听得清的鸟叫，0 = 没有鸟叫 / 只有噪音 / 听不清，-1 = 不确定（训练时不用）
"""
import csv, json, os, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('BIRD_DATA', os.path.join(HERE, 'data'))
LABELS = os.path.join(DATA, 'labels.csv')
LOCK = threading.Lock()


def load_labels():
    if not os.path.exists(LABELS): return {}
    return {r['file']: r['label'] for r in csv.DictReader(open(LABELS, encoding='utf-8'))}


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=HERE, **k)

    def log_message(self, *a): pass

    def translate_path(self, path):
        p = urlparse(path).path
        if p.startswith('/data/'):
            from urllib.parse import unquote
            rel = os.path.normpath(unquote(p[len('/data/'):]))
            if rel.startswith('..'): return os.path.join(DATA, '__nope__')
            return os.path.join(DATA, rel)
        return super().translate_path(path)

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        p = urlparse(self.path).path
        if p == '/':
            self.path = '/label.html'
        elif p == '/api/clips':
            meta = os.path.join(DATA, 'clips.csv')
            if not os.path.exists(meta): return self._json({'error': '还没有 data/clips.csv，先运行 fetch_clips.py'}, 404)
            rows = list(csv.DictReader(open(meta, encoding='utf-8')))
            return self._json({'clips': rows, 'labels': load_labels()})
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != '/api/label': return self._json({'error': 'not found'}, 404)
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
        f, lab = str(body.get('file', '')), str(body.get('label', ''))
        if not f or '/' in f or lab not in ('1', '0', '-1', ''):
            return self._json({'error': 'bad request'}, 400)
        with LOCK:
            labels = load_labels()
            if lab == '': labels.pop(f, None)
            else: labels[f] = lab
            tmp = LABELS + '.tmp'
            with open(tmp, 'w', newline='', encoding='utf-8') as fp:
                w = csv.writer(fp); w.writerow(['file', 'label']); w.writerows(sorted(labels.items()))
            os.replace(tmp, LABELS)
        return self._json({'ok': True, 'n': len(labels)})


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    os.makedirs(DATA, exist_ok=True)
    print(f'标注工具：http://localhost:{port}   （Ctrl+C 退出，进度已自动保存）')
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
