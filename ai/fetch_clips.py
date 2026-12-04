"""从 BirdWeather 下载一批黎明时段的录音，用来标注和训练。

和板子用的查询条件一样（当地 4:30–8:00、BirdNET 置信度 ≥ 0.7、有录音），
在过去若干天里随机挑时间窗口，去掉重复的录音。

    python fetch_clips.py            # 默认 500 段，约 200 MB
    python fetch_clips.py --n 800 --days 30
"""
import argparse, csv, json, os, random, subprocess, time
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
API = 'https://app.birdweather.com/graphql'
Q = '''query($from:ISO8601Date,$to:ISO8601Date){detections(first:60,period:{from:$from,to:$to},
validSoundscape:true,confidenceGte:0.7,timeOfDayGte:430,timeOfDayLte:800){nodes{
confidence species{commonName} station{id} soundscape{url duration startTime endTime filesize}}}}'''
# 用系统自带的 curl 联网：Mac 上 python.org 版 Python 常常缺根证书，curl 没这个问题


def gql(variables):
    out = subprocess.run(['curl', '-sS', '-m', '30', '-A', 'dawn-turntable-trainer/1.0', '-H', 'Content-Type: application/json',
                          '--data-binary', '@-', API], input=json.dumps({'query': Q, 'variables': variables}).encode(),
                         capture_output=True, check=True).stdout
    return json.loads(out)['data']['detections']['nodes']


def download(url, path):
    subprocess.run(['curl', '-sS', '-f', '-m', '60', '-A', 'dawn-turntable-trainer/1.0', '-o', path, url], check=True, capture_output=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=500, help='要下载多少段')
    ap.add_argument('--days', type=int, default=21, help='从过去多少天里随机挑')
    ap.add_argument('--out', default=os.path.join(HERE, 'data'))
    ap.add_argument('--max-per-station', type=int, default=6, help='每个台站最多几段，避免全是同一个地方')
    a = ap.parse_args()

    clip_dir = os.path.join(a.out, 'clips'); os.makedirs(clip_dir, exist_ok=True)
    meta_path = os.path.join(a.out, 'clips.csv')
    have = {}
    if os.path.exists(meta_path):
        for r in csv.DictReader(open(meta_path, encoding='utf-8')): have[r['url']] = r
    per_station = {}
    for r in have.values(): per_station[r['station']] = per_station.get(r['station'], 0) + 1
    print(f'已有 {len(have)} 段')

    now = datetime.now(timezone.utc)
    fails = 0
    while len(have) < a.n and fails < 30:
        t0 = now - timedelta(minutes=random.randint(60, a.days * 1440))
        try:
            nodes = gql({'from': t0.isoformat(), 'to': (t0 + timedelta(minutes=30)).isoformat()})
        except Exception as e:
            fails += 1; print('查询失败', e); time.sleep(2); continue
        groups = {}
        for d in nodes:
            s = d['soundscape']
            if not s or not s.get('url') or not s.get('duration'): continue
            g = groups.setdefault(s['url'], {'url': s['url'], 'station': str(d['station']['id']), 'duration': s['duration'],
                                              'filesize': s.get('filesize') or 0, 'species': set(), 'conf': 0, 'windows': []})
            g['species'].add(d['species']['commonName']); g['conf'] = max(g['conf'], d['confidence'])
            g['windows'].append(f"{s['startTime']:.1f}-{s['endTime']:.1f}")
        for g in groups.values():
            if len(have) >= a.n: break
            if g['url'] in have or per_station.get(g['station'], 0) >= a.max_per_station: continue
            if g['filesize'] > 1_500_000: continue
            fn = g['url'].rsplit('/', 1)[1]
            try:
                download(g['url'], os.path.join(clip_dir, fn))
            except Exception as e:
                print('下载失败', fn, e); continue
            row = {'file': fn, 'url': g['url'], 'station': g['station'], 'duration': g['duration'],
                   'species': '; '.join(sorted(g['species'])), 'confidence': f"{g['conf']:.3f}",
                   'birdnet_windows': ' '.join(g['windows'])}
            have[g['url']] = row; per_station[g['station']] = per_station.get(g['station'], 0) + 1
            print(f'{len(have):4d}/{a.n}  {fn}  {row["species"][:50]}')
        with open(meta_path, 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=['file', 'url', 'station', 'duration', 'species', 'confidence', 'birdnet_windows'])
            w.writeheader(); w.writerows(have.values())
        time.sleep(0.5)
    print(f'完成：{len(have)} 段，在 {clip_dir}')


if __name__ == '__main__':
    main()
