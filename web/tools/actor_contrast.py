"""Measure each actor against what lies behind it, from the pairs written by actor_contrast.js.

The actor's pixels are where the shown and hidden frames differ. For each of those pixels the
perceptual lightness (CIE L*, 0-100) of the figure is compared with the lightness of what lies
behind it in the hidden frame:
  dL        = median |L* difference| (how strongly the figure differs from its background)
  separable = share of the actor's pixels whose L* differs from what is behind by more than 10
              (how much of the figure actually stands out, whether darker or brighter)
  height    = the actor's pixel height on screen
A mean-luminance ratio is reported for reference only: it fails for a figure that is partly
darker and partly brighter than its background (the averages cancel).
Usage: python3 -I web/tools/actor_contrast.py <dir> [--csv out.csv]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def lum(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def lstar(y):
    return np.where(y > 216 / 24389, 116 * np.cbrt(y) - 16, y * 24389 / 27)


def measure(a_path, b_path):
    a = np.asarray(Image.open(a_path).convert('RGB'), dtype=np.float64)
    b = np.asarray(Image.open(b_path).convert('RGB'), dtype=np.float64)
    mask = np.abs(a - b).sum(axis=2) > 24
    n = int(mask.sum())
    if n < 20:
        return None
    la, lb = lum(a)[mask], lum(b)[mask]
    ma, mb = la.mean(), lb.mean()
    hi, lo = max(ma, mb), min(ma, mb)
    ys = np.nonzero(mask.any(axis=1))[0]
    dl = np.abs(lstar(la) - lstar(lb))
    return {'pixels': n, 'contrast': (hi + 0.05) / (lo + 0.05), 'dL': float(np.median(dl)), 'separable': float((dl > 10).mean()), 'height': int(ys[-1] - ys[0] + 1), 'actor_lum': float(ma), 'back_lum': float(mb)}


def main():
    d = Path(sys.argv[1])
    manifest = json.loads((d / 'manifest.json').read_text())
    rows = []
    for m in manifest:
        r = measure(d / f"{m['region']}__{m['actor']}_a.png", d / f"{m['region']}__{m['actor']}_b.png")
        if r:
            rows.append({**m, **r})
    print(f"{'region':11} {'actor':14} {'dL':>6} {'separable':>9} {'ratio':>6} {'height':>6} {'elements':>8}")
    for r in rows:
        flag = '  LOW' if r['separable'] < 0.5 else ''
        print(f"{r['region']:11} {r['actor']:14} {r['dL']:6.1f} {r['separable']:9.2f} {r['contrast']:6.2f} {r['height']:6d} {r['elements']:8d}{flag}")
    if '--csv' in sys.argv:
        out = Path(sys.argv[sys.argv.index('--csv') + 1])
        out.write_text('region,actor,dL,separable,ratio,height,elements\n' + ''.join(f"{r['region']},{r['actor']},{r['dL']:.2f},{r['separable']:.3f},{r['contrast']:.3f},{r['height']},{r['elements']}\n" for r in rows))


if __name__ == '__main__':
    main()
