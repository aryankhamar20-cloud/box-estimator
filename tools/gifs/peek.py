"""python tools/gifs/peek.py file.gif [i j k ...]  -> writes PNGs of the chosen frames (default: first, middle, last) next to the temp dir and prints frame count/durations."""
import sys, os
from PIL import Image
g = Image.open(sys.argv[1]); n = g.n_frames
idx = [int(x) for x in sys.argv[2:]] or [1, n // 2, n - 1]
tot = 0
for i in range(n):
    g.seek(i); tot += g.info.get('duration', 0)
print('frames', n, 'seconds %.1f' % (tot / 1000))
base = os.path.splitext(os.path.basename(sys.argv[1]))[0]
out = os.environ.get('TEMP', '.')
for i in idx:
    g.seek(min(i, n - 1)); p = os.path.join(out, 'peek-%s-%d.png' % (base, i)); g.convert('RGB').save(p); print(p)
