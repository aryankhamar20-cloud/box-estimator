"""Poster pictures for the demo GIFs (used by tools/build-manual.js).
   python tools/gifs/poster.py [--force] a.gif b.gif ...
   For every GIF a JPEG with the same name is saved next to it (the middle frame, same size, quality 70) unless the JPEG is already newer than the GIF.
   Prints one JSON object: {"<id>": {"w": 960, "h": 540, "frames": 40, "sec": 14.2, "kb": 612, "poster_kb": 48}, ...}
   The page shows the poster first and only loads the (large) GIF when someone presses Play."""
import json, os, sys
from PIL import Image


def main():
    args = [a for a in sys.argv[1:] if a != '--force']
    force = '--force' in sys.argv
    out = {}
    for gif in args:
        jpg = os.path.splitext(gif)[0] + '.jpg'
        gid = os.path.splitext(os.path.basename(gif))[0]
        try:
            im = Image.open(gif)
            n = getattr(im, 'n_frames', 1)
            sec = 0.0
            for i in range(n):
                im.seek(i)
                sec += im.info.get('duration', 100) / 1000.0
            if force or not os.path.exists(jpg) or os.path.getmtime(jpg) < os.path.getmtime(gif):
                im.seek(n // 2)
                im.convert('RGB').save(jpg, 'JPEG', quality=70, optimize=True)
            out[gid] = {'w': im.width, 'h': im.height, 'frames': n, 'sec': round(sec, 1),
                        'kb': round(os.path.getsize(gif) / 1024), 'poster_kb': round(os.path.getsize(jpg) / 1024)}
        except Exception as e:  # a broken GIF must not stop the build
            sys.stderr.write('poster failed for %s: %s\n' % (gif, e))
    print(json.dumps(out))


main()
