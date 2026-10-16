"""Builds one animated GIF from PNG frames.
   python tools/gifs/assemble.py frames.json out.gif [--width 960] [--colors 96]
   frames.json: [{"file": "path.png", "ms": 400}, ...]. Frames are resized to the width, quantised to ONE shared palette (small files,
   no flicker) and stored with GIF optimisation. Prints the file size; aim for under 1.5 MB per GIF."""
import json, sys, os
from PIL import Image


def main():
    args = sys.argv[1:]
    src, out = args[0], args[1]
    width = int(args[args.index('--width') + 1]) if '--width' in args else 960
    colors = int(args[args.index('--colors') + 1]) if '--colors' in args else 128
    frames = json.load(open(src, encoding='utf-8'))
    imgs = []
    for f in frames:
        im = Image.open(f['file']).convert('RGB')
        if im.width != width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        imgs.append(im)
    # one shared palette built from a mosaic of a few frames
    step = max(1, len(imgs) // 12)
    sample = [imgs[i] for i in range(0, len(imgs), step)][:12]
    mosaic = Image.new('RGB', (sample[0].width, sum(s.height for s in sample)))
    y = 0
    for s in sample:
        mosaic.paste(s, (0, y)); y += s.height
    pal = mosaic.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in imgs]
    durs = [max(40, int(f.get('ms', 400))) for f in frames]
    # merge identical neighbouring frames (add their time) to keep the file small
    out_f, out_d = [q[0]], [durs[0]]
    for im, d in zip(q[1:], durs[1:]):
        if im.tobytes() == out_f[-1].tobytes():
            out_d[-1] += d
        else:
            out_f.append(im); out_d.append(d)
    out_f[0].save(out, save_all=True, append_images=out_f[1:], duration=out_d, loop=0, optimize=True, disposal=1)
    print('%s: %d frames, %.0f KB, %dx%d' % (out, len(out_f), os.path.getsize(out) / 1024, out_f[0].width, out_f[0].height))


main()
