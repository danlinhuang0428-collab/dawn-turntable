"""试听板子会怎么处理：对每段录音跑一遍和板子完全相同的判断、剪辑和音量处理，
把要播放的结果存成 wav，放在 data/preview/ 里。

    python preview.py               # 用 ../firmware/dawn_turntable/bird_model.h
    python preview.py --n 30        # 只处理前 30 段
"""
import argparse, csv, os, wave
import numpy as np
import bd

HERE = os.path.dirname(os.path.abspath(__file__))


def windows(s):
    out = []
    for w in (s or '').split():
        a, b = w.split('-'); out.append((float(a), float(b)))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=os.path.join(HERE, 'data'))
    ap.add_argument('--model', default=os.path.join(bd.FW, 'bird_model.h'))
    ap.add_argument('--n', type=int, default=0)
    a = ap.parse_args()
    W, thr, keep = bd.load_model(a.model)
    print('模型：' + (f'已训练（阈值 {thr:.3f}）' if W is not None else '还没训练，用 BirdNET 窗口剪辑'))
    out_dir = os.path.join(a.data, 'preview'); os.makedirs(out_dir, exist_ok=True)
    rows = list(csv.DictReader(open(os.path.join(a.data, 'clips.csv'), encoding='utf-8')))
    if a.n: rows = rows[:a.n]
    cnt = [0] * 4; sec_in = sec_out = 0
    with open(os.path.join(out_dir, 'result.csv'), 'w', newline='', encoding='utf-8') as fp:
        w = csv.writer(fp); w.writerow(['file', 'result', 'score', 'seconds_in', 'seconds_out', 'species'])
        for r in rows:
            pcm = bd.decode(os.path.join(a.data, 'clips', r['file']))
            code, y, score = bd.prepare(pcm, W, thr, keep, windows(r.get('birdnet_windows')))
            cnt[code] += 1; sec_in += len(pcm) / bd.SR; sec_out += len(y) / bd.SR
            w.writerow([r['file'], bd.REASONS[code], f'{score:.3f}', f'{len(pcm) / bd.SR:.1f}', f'{len(y) / bd.SR:.1f}', r['species']])
            if code == 0:
                with wave.open(os.path.join(out_dir, r['file'].replace('.flac', '.wav')), 'wb') as wf:
                    wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(bd.SR); wf.writeframes(y.tobytes())
    print(f'{len(rows)} 段：播放 {cnt[0]}，太小声 {cnt[1]}，没鸟 {cnt[2]}，太短 {cnt[3]}；'
          f'总时长 {sec_in:.0f} 秒 → {sec_out:.0f} 秒。结果在 {os.path.relpath(out_dir, HERE)}/（result.csv + wav）')


if __name__ == '__main__':
    main()
