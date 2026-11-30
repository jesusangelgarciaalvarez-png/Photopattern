import json, os, sys
import numpy as np
from PIL import Image
src = sys.argv[1]; ids = json.load(open(sys.argv[2]))
out = {}
for i in ids:
    im = Image.open(os.path.join(src, i + '.jpg')).convert('RGB')
    im.thumbnail((80, 80), Image.LANCZOS)            # roughly a medium pattern
    q = im.quantize(colors=30, method=Image.Quantize.MEDIANCUT)
    pal = np.array(q.getpalette()[:90]).reshape(30, 3).astype(float)
    lab = np.asarray(q)
    counts = np.bincount(lab.ravel(), minlength=30)
    # merge perceptually-close palette colors (greedy, by usage)
    order = np.argsort(-counts); rep = {}
    reps = []
    for c in order:
        if counts[c] == 0: continue
        for r in reps:
            if np.linalg.norm(pal[c] - pal[r]) < 28: rep[c] = r; break
        else: reps.append(c); rep[c] = c
    m = np.vectorize(lambda v: rep.get(v, v))(lab)
    used = np.bincount(m.ravel(), minlength=30)
    share = np.sort(used[used > 0])[::-1] / used.sum()
    distinct = int((share > 0.01).sum())               # colors that really matter
    boundary = ((m[1:, :] != m[:-1, :]).mean() + (m[:, 1:] != m[:, :-1]).mean()) / 2
    pad = np.pad(m, 1, mode='edge')
    same = (pad[1:-1, :-2] == m) | (pad[1:-1, 2:] == m) | (pad[:-2, 1:-1] == m) | (pad[2:, 1:-1] == m)
    isolated = 1 - same.mean()
    score = distinct * 1.0 + boundary * 30 + isolated * 80
    out[i] = {'distinct': distinct, 'boundary': round(float(boundary), 3), 'isolated': round(float(isolated), 3), 'score': round(float(score), 1)}
scores = sorted(v['score'] for v in out.values())
t1, t2 = scores[len(scores) * 3 // 10], scores[len(scores) * 7 // 10]
for v in out.values():
    v['level'] = 'easy' if v['score'] <= t1 else ('medium' if v['score'] <= t2 else 'hard')
json.dump(out, open(sys.argv[3], 'w'), indent=1)
for i, v in sorted(out.items(), key=lambda kv: kv[1]['score']):
    print(f"{v['level']:6} {v['score']:5.1f} d{v['distinct']:2d} b{v['boundary']:.2f} i{v['isolated']:.2f} {i}")
