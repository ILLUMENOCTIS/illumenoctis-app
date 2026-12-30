# Builds beta/index.html from dash/index.html: same engine, read-only guard first, new frame last.
import re, sys
V = sys.argv[1] if len(sys.argv) > 1 else 'b1'
h = open('../dash/index.html', encoding='utf-8').read()
assert h.count('<head>') == 1
h = h.replace('<head>', '<head><base href="../dash/"><script src="../beta/guard.js?v=' + V + '"></script>', 1)
i = h.index('<script src="../illu-net.js')
assert h.index('../beta/guard.js') < i
h = h.replace('<title>ILLUMÉNOCTIS</title>', '<title>ILLUMÉNOCTIS Beta</title>', 1)
h = h.rstrip() + '\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:wght@500&family=IBM+Plex+Mono:wght@400;500&display=swap"><link rel="stylesheet" href="../beta/beta.css?v=' + V + '"><script src="../beta/beta.js?v=' + V + '"></script>\n'
open('index.html', 'w', encoding='utf-8').write(h)
print('ok', len(h))
