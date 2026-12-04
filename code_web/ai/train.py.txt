"""训练“有没有鸟叫”小模型，导出给板子用的 bird_model.h。

    python train.py                     # 用 data/clips.csv + data/labels.csv
    python train.py --precision 0.95    # 更严格：宁可多扔，也尽量不放没鸟的

做的事：
  1. 用板子上同一份 C 代码解码、重采样、算特征（bd.py → birddet.h）
  2. 按台站分 5 折交叉验证，得到“没见过的台站”上的真实效果，并选阈值
  3. 用全部数据训练最终模型，导出 ../firmware/dawn_turntable/bird_model.h
  4. 用 C 版前向再算一遍，确认和 PyTorch 结果一致
  5. 把模型和你标注不一致的片段列进 data/review.csv，方便回头复查标注
"""
import argparse, csv, datetime, os, random, sys
import numpy as np
import torch, torch.nn as nn, torch.nn.functional as F
import bd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_H = os.path.join(HERE, '..', 'firmware', 'dawn_turntable', 'bird_model.h')
MIN_PEAK_DB = -50.0          # 和固件一致：比这更小的录音直接跳过，不参与训练


class Net(nn.Module):
    """结构必须和 birddet.h 的 bd_patch_logit 一模一样"""
    def __init__(s):
        super().__init__()
        s.c1, s.n1 = nn.Conv2d(1, 8, 3, padding=1), nn.BatchNorm2d(8)
        s.c2, s.n2 = nn.Conv2d(8, 16, 3, padding=1), nn.BatchNorm2d(16)
        s.c3, s.n3 = nn.Conv2d(16, 32, 3, padding=1), nn.BatchNorm2d(32)
        s.f1, s.f2 = nn.Linear(32, 16), nn.Linear(16, 1)
        s.drop = nn.Dropout(0.2)

    def forward(s, x):                       # x: [N,100,32] → [N] logit
        x = x.unsqueeze(1)
        x = F.max_pool2d(F.relu(s.n1(s.c1(x))), 2)
        x = F.max_pool2d(F.relu(s.n2(s.c2(x))), 2)
        x = F.relu(s.n3(s.c3(x))).amax(dim=(2, 3))
        return s.f2(s.drop(F.relu(s.f1(x)))).squeeze(1)


def export_weights(net):
    """BatchNorm 折进卷积，按 birddet.h 的顺序摊平成一个 float 数组"""
    net = net.eval(); out = []
    for c, n in ((net.c1, net.n1), (net.c2, net.n2), (net.c3, net.n3)):
        s = (n.weight / torch.sqrt(n.running_var + n.eps)).detach()
        out += [(c.weight.detach() * s[:, None, None, None]).reshape(-1), ((c.bias.detach() - n.running_mean) * s + n.bias.detach())]
    out += [net.f1.weight.detach().reshape(-1), net.f1.bias.detach(), net.f2.weight.detach().reshape(-1), net.f2.bias.detach()]
    W = torch.cat(out).numpy().astype(np.float32)
    assert len(W) == bd.NW, (len(W), bd.NW)
    return W


def load(args):
    meta = {r['file']: r for r in csv.DictReader(open(os.path.join(args.data, 'clips.csv'), encoding='utf-8'))}
    lab_path = os.path.join(args.data, 'labels.csv')
    if not os.path.exists(lab_path): sys.exit('没有 data/labels.csv：先运行 label_server.py 标注')
    labels = {r['file']: int(r['label']) for r in csv.DictReader(open(lab_path, encoding='utf-8'))}
    items, quiet = [], 0
    for f, y in sorted(labels.items()):
        if y not in (0, 1) or f not in meta: continue
        pcm = bd.decode(os.path.join(args.data, 'clips', f))
        peak = 20 * np.log10(np.abs(pcm.astype(np.float32)).max() / 32768 + 1e-9)
        if peak < MIN_PEAK_DB: quiet += 1; continue
        feat = bd.features(pcm)
        items.append({'file': f, 'y': y, 'station': meta[f]['station'], 'feat': feat, 'species': meta[f]['species']})
    print(f'可用 {len(items)} 段（有鸟 {sum(i["y"] for i in items)}，没有 {sum(1 - i["y"] for i in items)}）；'
          f'另有 {quiet} 段峰值低于 {MIN_PEAK_DB:.0f} dB，板子会直接跳过，不参与训练')
    return items


def augment(feat, rng, negs):
    T = len(feat)
    if T > bd.PATCH:                                    # 随机平移切块位置
        s = rng.integers(0, bd.STRIDE); feat = feat[s:]
    feat = feat.copy()
    if negs and rng.random() < 0.5:                     # 混进一段“没鸟”的背景（对数域相加）
        n = negs[rng.integers(len(negs))]
        L = min(len(feat), len(n)); o = rng.integers(0, len(n) - L + 1)
        feat[:L] = np.logaddexp(feat[:L], n[o:o + L] + rng.uniform(-3, 0))
    for _ in range(rng.integers(0, 3)):                 # 频段遮挡
        w = rng.integers(1, 5); m0 = rng.integers(0, bd.NMEL - w); feat[:, m0:m0 + w] = 0
    if rng.random() < 0.5:                              # 时间遮挡
        w = rng.integers(5, 20); t0 = rng.integers(0, max(1, len(feat) - w)); feat[t0:t0 + w] = 0
    return feat


def batch_logits(net, feats):
    """每段切成若干 1 秒块，整段的分数 = 所有块里最大的那个（和板子上的判断一样）"""
    P = [bd.patches(f) for f in feats]
    x = torch.from_numpy(np.concatenate(P))
    z = net(x)
    out, k = [], 0
    for p in P: out.append(z[k:k + len(p)].max()); k += len(p)
    return torch.stack(out), z, P


def train_one(items, epochs, seed, log=False):
    torch.manual_seed(seed); rng = np.random.default_rng(seed)
    net = Net(); opt = torch.optim.AdamW(net.parameters(), 3e-3, weight_decay=1e-3)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    negs = [i['feat'] for i in items if i['y'] == 0]
    pos_w = torch.tensor(max(1.0, len(negs) / max(1, len(items) - len(negs))))
    for ep in range(epochs):
        net.train(); order = rng.permutation(len(items)); tot = 0
        for b in range(0, len(order), 16):
            bi = [items[j] for j in order[b:b + 16]]
            feats = [augment(i['feat'], rng, negs if i['y'] == 1 else None) for i in bi]
            y = torch.tensor([float(i['y']) for i in bi])
            logit, _, _ = batch_logits(net, feats)
            loss = F.binary_cross_entropy_with_logits(logit, y, pos_weight=pos_w)
            opt.zero_grad(); loss.backward(); opt.step(); tot += loss.item() * len(bi)
        sched.step()
        if log and (ep % 10 == 9 or ep == epochs - 1): print(f'  第 {ep + 1:3d} 轮  loss {tot / len(items):.3f}')
    return net.eval()


@torch.no_grad()
def scores(net, items):
    return np.array([torch.sigmoid(batch_logits(net, [i['feat']])[0][0]).item() for i in items])


def pick_threshold(s, y, target):
    best = None
    for t in np.unique(np.round(s, 3)):
        keep = s >= t
        if keep.sum() < 5: continue
        prec, rec = y[keep].mean(), keep[y == 1].mean()
        if prec >= target and (best is None or rec > best[2]): best = (float(t), prec, rec)
    if best is None:                                  # 达不到目标精度：取精度最高的那个
        t = float(np.quantile(s, 0.9)); keep = s >= t; best = (t, y[keep].mean(), keep[y == 1].mean())
        print(f'  ⚠ 交叉验证达不到 {target:.0%} 精度；先用最严格的阈值。多标一些数据再训练会更好。')
    return best


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=os.path.join(HERE, 'data'))
    ap.add_argument('--epochs', type=int, default=60)
    ap.add_argument('--precision', type=float, default=0.90, help='放出来的片段里“真有鸟”的比例至少要多少')
    ap.add_argument('--folds', type=int, default=5)
    ap.add_argument('--out', default=OUT_H)
    a = ap.parse_args()
    torch.set_num_threads(max(1, os.cpu_count() // 2))

    items = load(a)
    y = np.array([i['y'] for i in items])
    if len(items) < 60 or y.sum() < 15 or (1 - y).sum() < 15:
        sys.exit('标注太少：至少要 60 段，“有鸟”和“没有”各 15 段以上（推荐 300 段、各 80 段以上）')

    # 1) 按台站分折：同一个台站的录音不会同时出现在训练和验证里
    stations = sorted({i['station'] for i in items}); random.Random(0).shuffle(stations)
    fold_of = {s: k % a.folds for k, s in enumerate(stations)}
    oof = np.zeros(len(items))
    for k in range(a.folds):
        tr = [i for i in items if fold_of[i['station']] != k]; va_idx = [j for j, i in enumerate(items) if fold_of[i['station']] == k]
        print(f'交叉验证 第 {k + 1}/{a.folds} 折：训练 {len(tr)} 段，验证 {len(va_idx)} 段')
        net = train_one(tr, a.epochs, seed=k)
        oof[va_idx] = scores(net, [items[j] for j in va_idx])

    thr, prec, rec = pick_threshold(oof, y, a.precision)
    acc = ((oof >= thr) == y).mean()
    base = y.mean()
    print(f'\n交叉验证（没见过的台站）：阈值 {thr:.3f}  →  放出来的里有鸟 {prec:.0%}（不筛的话是 {base:.0%}），'
          f'有鸟的片段保留 {rec:.0%}，总准确率 {acc:.0%}')

    # 2) 全部数据训练最终模型
    print('\n用全部数据训练最终模型…')
    net = train_one(items, a.epochs, seed=123, log=True)
    W = export_weights(net)

    # 3) C 版和 PyTorch 对一遍
    worst = 0
    with torch.no_grad():
        for i in items[:min(40, len(items))]:
            pt = torch.sigmoid(net(torch.from_numpy(bd.patches(i['feat'])))).numpy()
            pc = bd.c_detect(W, i['feat'])
            worst = max(worst, float(np.abs(pt - pc).max()))
    print(f'C 版与 PyTorch 最大差异 {worst:.2e}', '✓' if worst < 1e-3 else '✗ 不一致，请把输出发给我')
    if worst >= 1e-3: sys.exit(1)

    keep = max(0.2, thr * 0.5)
    stamp = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write(f'''/* bird_model.h — 由 ai/train.py 自动生成（{stamp}），不要手改
 * 训练数据：{len(items)} 段 BirdWeather 录音（有鸟 {int(y.sum())}，没有 {int((1 - y).sum())}），{len(stations)} 个台站
 * 交叉验证（没见过的台站）：放出来的片段里有鸟 {prec:.0%}，有鸟的片段保留 {rec:.0%}
 */
#pragma once
#define BIRD_MODEL_TRAINED 1
static const float BIRD_THR  = {thr:.4f}f;   /* 整段最高分 ≥ 这个值才播放 */
static const float BIRD_KEEP = {keep:.4f}f;   /* 剪辑时保留分数 ≥ 这个值的每一秒 */
static const float BIRD_W[{len(W)}] = {{
''')
        for k in range(0, len(W), 8): f.write('  ' + ', '.join(f'{v:.8g}f' for v in W[k:k + 8]) + ',\n')
        f.write('};\n')
    print(f'\n已写入 {os.path.relpath(a.out, HERE)}（阈值 {thr:.3f}，剪辑保留 {keep:.3f}）')

    # 4) 列出模型和标注不一致的片段（可能是标错了，也可能是模型错了）
    rv = os.path.join(a.data, 'review.csv')
    with open(rv, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['file', 'your_label', 'model_score', 'species'])
        for j in np.argsort(-np.abs(oof - y)):
            if (oof[j] >= thr) != y[j]: w.writerow([items[j]['file'], y[j], f'{oof[j]:.3f}', items[j]['species']])
    print(f'模型和你的标注不一致的片段列在 {os.path.relpath(rv, HERE)}，可以在标注工具里重听确认。')


if __name__ == '__main__':
    main()
