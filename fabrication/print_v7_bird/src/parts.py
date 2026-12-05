# 鸟形前盒 v2：挖空罩子 + 内嵌底座 + 3 根螺丝柱（#6×3/4" 沉头从正面拧）
import numpy as np, os, trimesh
from scipy import ndimage as ndi
from skimage import measure
from field import form_field
G = float(os.environ.get('G', '0.4'))
WALL = 2.0          # 罩子壁厚
CLR = 0.25          # 底座与罩子内壁间隙
BASE_T = 2.5        # 底座厚（同原底座）
POSTS = [(5.6, 26.6), (-18.4, -19.8), (1.2, -27.0)]
S6T, S6C = 2.9/2, 3.8/2
SCREW = 19.05       # #6 × 3/4" 沉头（全长含头）
xs, ys, X, Y, ins, d2, Z = form_field(G)
t = -d2
zs = np.arange(-1.0, Z.max() + 1.5, G)
Zg = zs[None, None, :]
Xg, Yg = X[:, :, None], Y[:, :, None]
F_out = np.maximum(np.maximum(d2[:, :, None], Zg - Z[:, :, None]), 0.1 - Zg).astype(np.float32)   # 外形（底面 z=0.1，最后整体下移 0.1）
# 内腔：外形向内偏 WALL，底面不算边界（z<=0.1 按柱体延伸）
S = (d2[:, :, None] < 0) & ((Zg < Z[:, :, None]) | (Zg <= 0.1))
Ein = ndi.distance_transform_edt(S) * G - G / 2
C = ndi.gaussian_filter((WALL - Ein).astype(np.float32), 1.0)          # <0 = 内腔
del Ein, S
k = int(np.ceil(3.6 / G)); yy, xx = np.mgrid[-k:k+1, -k:k+1]
Zmin = ndi.minimum_filter(np.where(ins, Z, 0), footprint=np.hypot(xx, yy) * G <= 3.6)
def at(A, x, y): return A[np.argmin(np.abs(ys - y)), np.argmin(np.abs(xs - x))]
cap = np.maximum(F_out, -C)
base = np.maximum(np.maximum(t[:, :, None] * -1 + (WALL + CLR), Zg - (BASE_T + 0.1)), 0.1 - Zg)   # 内嵌底座
info = []
for (px, py) in POSTS:
    rr = np.hypot(Xg - px, Yg - py)
    zh = at(Zmin, px, py) - 0.1 + 0.1           # 沉头顶面（网格坐标，含 0.1 偏移）
    zh = at(Zmin, px, py)                       # Z 场本身以 z=0 为底，网格里底面在 0.1
    zh_g = zh + 0.1
    zb = zh_g - 4.5                             # 罩子凸台底面
    boss = np.maximum(np.maximum(rr - 4.5, zb - Zg), F_out)
    cap = np.minimum(cap, boss)
    post = np.maximum(np.maximum(rr - 4.0, Zg - zb), 0.1 - Zg)  # 底座立柱，顶面顶住凸台
    base = np.minimum(base, post)
    tip = zh_g - SCREW
    hole = np.minimum(np.minimum(rr - S6C,                                   # #6 过孔
                      np.maximum((rr - (3.5 + (Zg - zh_g) * 0.869)) * 0.755, Zg - zh_g)),   # 82° 沉头
                      np.maximum(rr - 3.6, zh_g - Zg))                       # 沉头上方让开曲面
    cap = np.maximum(cap, -hole)
    pilot = np.maximum(rr - S6T, (tip - 0.5) - Zg)
    base = np.maximum(base, -pilot)
    info.append(dict(xy=(px, py), head_top=round(zh, 2), boss_bottom=round(zb - 0.1, 2), tip=round(tip - 0.1, 2),
                     engage=round(zb - tip, 1), pilot_bottom=round(tip - 0.6, 2)))
rc = np.hypot(Xg, Yg)
base = np.maximum(base, -(rc - 10.8 / 2))      # 中心螺纹管孔
for i in info: print(i)
def mesh(F, name):
    v, f, _, _ = measure.marching_cubes(F, 0, spacing=(G, G, G))
    v = v[:, [1, 0, 2]]; v[:, 0] += xs[0]; v[:, 1] += ys[0]; v[:, 2] += zs[0] - 0.1
    m = trimesh.Trimesh(v, f[:, [0, 2, 1]], process=True)
    m.update_faces(m.nondegenerate_faces()); m.merge_vertices(); m.remove_unreferenced_vertices()
    if m.volume < 0: m.invert()
    print(name, 'watertight', m.is_watertight, 'faces', len(m.faces), 'vol cm3 %.1f' % (m.volume / 1000),
          'bounds', np.round(m.bounds, 2).tolist(), 'bodies', len(m.split(only_watertight=False)))
    m.export(name); return m
mc = mesh(cap, 'bird_cap.stl'); mb = mesh(base, 'bird_base.stl')
np.savez('dbg.npz', C=C[:, :, ::1].astype(np.float32), zs=zs, xs=xs, ys=ys, Z=Z, ins=ins)
