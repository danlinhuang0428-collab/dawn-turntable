# 用户草图 → 规整波浪：同角度、同周期、同振幅、同槽宽，按列等距排
import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
SCALE = float(__import__('os').environ.get('WSCALE','0.8'))   # 整体缩放（v3 = 1.0）
ANG = 70.0          # 波浪前进方向（度，从 +x 逆时针）
PER = 6.0           # 每个 U 的宽度
AMP = 4.2           # 起伏高度（中心线）
SLOT = 2.0          # 槽宽
COL = 9.2           # 列间距（垂直于前进方向）
S0 = -16.4          # 第一列位置
# (列号, 沿前进方向的中心位置, U 的个数) —— 按草图
WAVES = [(0, 1.0, 3), (1, 10.0, 2), (1, -10.0, 2), (2, 14.0, 3), (2, -10.5, 3), (3, 2.0, 4), (4, 3.5, 2)]
a = np.array([np.cos(np.radians(ANG)), np.sin(np.radians(ANG))]); e = np.array([a[1], -a[0]])
def centerline(col, t, n):
    u = np.linspace(-n * PER / 2, n * PER / 2, 60 * n)
    h = AMP * (np.sqrt(np.sin(np.pi * (u + n * PER / 2) / PER) ** 2 + 0.08 ** 2) - 0.08) / (1 - 0.08)   # 尖角略圆
    h -= AMP / 2
    c = (S0 + col * COL) * e + t * a
    return SCALE * (c + np.outer(u, a) + np.outer(h, e))
LINES = [centerline(*w) for w in WAVES]
def slots(width=SLOT):
    return unary_union([LineString(p).buffer(width / 2, cap_style=1, quad_segs=12) for p in LINES])
if __name__ == '__main__':
    s = slots(); gs = list(s.geoms)
    md = min(gs[i].distance(gs[j]) for i in range(len(gs)) for j in range(i + 1, len(gs)))
    print('slots', len(gs), 'area %.0f mm2' % s.area, 'min wall %.1f' % md, 'over speaker %.0f%%' % (s.intersection(Point(0, 0).buffer(20)).area / s.area * 100),
          'max R %.1f' % max(np.hypot(*p.T).max() for p in LINES))
    for P in [(5.6, 26.6), (-18.4, -19.8), (1.2, -27.0)]: print('post', P, 'dist to slots %.1f' % s.distance(Point(P)))
