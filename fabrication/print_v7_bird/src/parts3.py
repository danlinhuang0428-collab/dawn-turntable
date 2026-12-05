# 鸟形前盒 v3：挖空罩子 + 波浪透声孔 + 内嵌底座（定位销 + 3 个弹片卡扣 + 热熔胶），正面无螺丝孔
import numpy as np, os, trimesh
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure
from field import form_field
from waves_reg import LINES, SLOT
from functools import reduce
def _mx(L): return reduce(np.maximum, L)
G = float(os.environ.get('G', '0.3'))
WALL, CLR, BASE_T = 2.0, 0.25, 2.5
PINS = [(0.8, 25.8), (-22.4, -13.0), (2.4, -24.2)]
SNAPS = [(36.0, 35.0), (-10.9, -51.3), (-35.4, 3.4)]
xs, ys, X, Y, ins, d2, Z = form_field(G)
t = -d2
zs = np.arange(-1.0, Z.max() + 1.5, G)
Zg = zs[None, None, :]; Xg, Yg = X[:, :, None], Y[:, :, None]; T3 = t[:, :, None]
F_out = np.maximum(np.maximum(d2[:, :, None], Zg - Z[:, :, None]), 0.1 - Zg).astype(np.float32)
S = (d2[:, :, None] < 0) & ((Zg < Z[:, :, None]) | (Zg <= 0.1))
Ein = ndi.distance_transform_edt(S) * G - G / 2
C = ndi.gaussian_filter((WALL - Ein).astype(np.float32), 1.0); del Ein, S
k = int(np.ceil(4.5 / G)); yy, xx = np.mgrid[-k:k+1, -k:k+1]
Zmin = ndi.minimum_filter(np.where(ins, Z, 0), footprint=np.hypot(xx, yy) * G <= 4.5)
def at(A, x, y): return A[np.argmin(np.abs(ys - y)), np.argmin(np.abs(xs - x))]
Z0 = 0.1   # 网格里底面高度，最后整体下移
cap = np.maximum(F_out, -C)
base = np.maximum(np.maximum(-(T3 - (WALL + CLR)), Zg - (BASE_T + Z0)), Z0 - Zg)
info = []
# ---- 定位销：罩子凸台里的盲孔 Ø6.4 深 6；底座立柱 Ø8 顶住凸台，上面 Ø6 销伸进去 5.5
for (px, py) in PINS:
    rr = np.hypot(Xg - px, Yg - py)
    sock_top = at(Zmin, px, py) - 2.2 + Z0
    zb = sock_top - 6.0
    cap = np.minimum(cap, np.maximum(np.maximum(rr - 4.5, zb - Zg), F_out))
    cap = np.maximum(cap, -np.maximum(np.maximum(rr - 3.2, zb - 1 - Zg), Zg - sock_top))
    post = np.maximum(np.maximum(rr - 4.0, Zg - zb), Z0 - Zg)
    pin = np.maximum(np.maximum(rr - 3.0, Zg - (zb + 5.5)), zb - 0.5 - Zg)
    base = np.minimum(base, np.minimum(post, pin))
    info.append(('pin', (px, py), 'boss bottom %.1f' % (zb - Z0), 'post height %.1f' % (zb - Z0)))
# ---- 弹片卡扣：底座边缘切出一条 14 mm 长的悬臂舌片，外侧带 0.85 凸点；罩子内壁对应开槽
gy, gx = np.gradient(t, G)
for (px, py) in SNAPS:
    iy, ix = np.argmin(np.abs(ys - py)), np.argmin(np.abs(xs - px))
    # 贴到最近的底座边（t = WALL+CLR）
    n = np.array([gx[iy, ix], gy[iy, ix]]); n /= np.linalg.norm(n)       # 指向内部
    tau = np.array([-n[1], n[0]])
    s = ((Xg - px) * tau[0] + (Yg - py) * tau[1])
    near = np.hypot(Xg - px, Yg - py) - 11.0          # 卡扣特征只在这个点 11 mm 内生效（不然条带会穿到鸟身另一侧）
    E = WALL + CLR
    slot_long = np.maximum(np.maximum(np.abs(s) - 7.5, np.maximum(E + 2.0 - T3, T3 - (E + 3.0))), -1)   # 舌片内侧 1 mm 缝
    slot_end = np.maximum(np.maximum(np.abs(s - 8.0) - 0.5, np.maximum(E - 0.5 - T3, T3 - (E + 3.0))), -1)  # 自由端断开
    cut = np.maximum(np.minimum(slot_long, slot_end), near)
    base = np.maximum(base, -np.maximum(cut, np.maximum(Z0 - 1 - Zg, Zg - (BASE_T + Z0 + 1))))
    # 凸点：从底座边向外 0.85，z 0.6–1.8，上沿 45° 导入
    zc = Zg - Z0
    bead = _mx([near, np.abs(s - 0.5) - 5.0, (E - 0.85) - T3 + np.maximum(zc - 1.55, 0) * 1.13, T3 - E - 0.2, 1.0 - zc, zc - 2.3])
    base = np.minimum(base, bead)
    # 罩子内壁卡槽：深到 t = 1.3，z 0.4–2.1，长 12
    groove = _mx([near, np.abs(s - 0.5) - 6.0, 1.3 - T3, T3 - (E + 0.5), 0.9 - zc, zc - 2.45])
    cap = np.maximum(cap, -groove)
    info.append(('snap', (px, py), 'n', np.round(n, 2)))
# ---- 波浪透声孔：竖直切穿罩子顶壳
pts = np.vstack([np.c_[np.interp(np.linspace(0, 1, 4000), np.linspace(0, 1, len(L)), L[:, 0]),
                       np.interp(np.linspace(0, 1, 4000), np.linspace(0, 1, len(L)), L[:, 1])] for L in LINES])
dist, _ = cKDTree(pts).query(np.c_[X.ravel(), Y.ravel()])
sl2 = (dist.reshape(X.shape) - SLOT / 2).astype(np.float32)
cap = np.maximum(cap, -np.maximum(sl2[:, :, None], 8.0 - Zg))
rc = np.hypot(Xg, Yg)
base = np.maximum(base, -(rc - 10.8 / 2))
for i in info: print(*i)
def mesh(F, name):
    v, f, _, _ = measure.marching_cubes(F, 0, spacing=(G, G, G))
    v = v[:, [1, 0, 2]]; v[:, 0] += xs[0]; v[:, 1] += ys[0]; v[:, 2] += zs[0] - Z0
    m = trimesh.Trimesh(v, f[:, [0, 2, 1]], process=True)
    m.update_faces(m.nondegenerate_faces()); m.merge_vertices(); m.remove_unreferenced_vertices()
    if m.volume < 0: m.invert()
    print(name, 'watertight', m.is_watertight, 'faces', len(m.faces), 'vol cm3 %.1f' % (m.volume / 1000),
          'bounds', np.round(m.bounds, 2).tolist(), 'bodies', len(m.split(only_watertight=False)))
    m.export(name); return m
mesh(cap, 'bird_cap_v3.stl'); mesh(base, 'bird_base_v3.stl')
