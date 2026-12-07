# 鸟形前盒 v4：光滑外形（无直壁）+ 波浪孔 80% + 定位销 + 弹片卡扣
# 外表面直接用 smooth_form.py 的网格，不经过体素，所以表面不会有台阶 / 褶皱；
# 只有藏在里面的内腔用体素 + marching cubes。其余细节全部用 manifold 布尔运算。
# 用法：先 python smooth_form.py，再 python parts4.py（当前目录需要 form.npz、waves_reg.py）
import numpy as np, trimesh, manifold3d as m3
from scipy import ndimage as ndi
from skimage import measure
from shapely.geometry import Polygon, Point, box
from shapely import affinity
from matplotlib.tri import Triangulation, LinearTriInterpolator
from waves_reg import slots

F = np.load('form.npz'); V, T, Zv, B = F['V'], F['T'], F['Z'], F['B']
poly = Polygon(B)
WALL, CLR, BASE_T = 2.0, 0.25, 2.5
E = WALL + CLR
PINS = [(0.8, 25.8), (-22.4, -13.0), (2.4, -24.2)]
SNAPS = [(36.0, 35.0), (-10.9, -51.3), (-35.4, 3.4)]


def MF(tm):
    return m3.Manifold(m3.Mesh(vert_properties=np.asarray(tm.vertices, np.float32),
                               tri_verts=np.asarray(tm.faces, np.uint32)))


def TM(mf):
    m = mf.to_mesh()
    return trimesh.Trimesh(np.asarray(m.vert_properties)[:, :3], np.asarray(m.tri_verts), process=False)


def CS(geom):
    loops = []
    for g in getattr(geom, 'geoms', [geom]):
        if g.is_empty or g.area < 1e-4:
            continue
        loops.append(np.asarray(g.exterior.coords)[:-1])
        loops += [np.asarray(i.coords)[:-1] for i in g.interiors]
    return m3.CrossSection(loops, m3.FillRule.EvenOdd)


def prism(geom, z0, z1):
    geom = geom.buffer(0).simplify(0.004)
    p = CS(geom).extrude(z1 - z0).translate((0, 0, z0))
    if p.status() != m3.Error.NoError:
        raise RuntimeError(f'prism {p.status()} area {geom.area}')
    return p


def cyl(x, y, r, z0, z1):
    return m3.Manifold.cylinder(z1 - z0, r, r, 96).translate((x, y, z0))


# ---- 外形（光滑网格）
n = len(V)
outer_tm = trimesh.Trimesh(np.r_[np.c_[V, Zv], np.c_[V, 0 * Zv]],
                           np.r_[T, np.where(Zv <= 1e-9, np.arange(n), n + np.arange(n))[T][:, ::-1]], process=True)
outer_tm.remove_unreferenced_vertices()
if outer_tm.volume < 0:
    outer_tm.invert()
outer = MF(outer_tm)

# ---- 内腔：外形向内偏 WALL（底面不算边界）
zi = LinearTriInterpolator(Triangulation(V[:, 0], V[:, 1], T), Zv)
G = 0.25
xs = np.arange(-55, 52, G); ys = np.arange(-60, 55, G)
X, Y = np.meshgrid(xs, ys)
Zg = np.asarray(zi(X, Y).filled(-1.0))
zs = np.arange(-1.5, Zv.max() + 1.0, G)
S = np.zeros((len(ys), len(xs), len(zs)), bool)
for k, z in enumerate(zs):
    S[:, :, k] = (Zg > z) if z > 0 else (Zg > 0)
Ein = ndi.distance_transform_edt(S) * G - G / 2
C = ndi.gaussian_filter((WALL - Ein).astype(np.float32), 1.0)
del Ein
C[:, :, :2] = 1.0                                   # 最底两层封口（在 z<-1，布尔后自然开口）
v, f, _, _ = measure.marching_cubes(C, 0, spacing=(G, G, G))
v = v[:, [1, 0, 2]]; v[:, 0] += xs[0]; v[:, 1] += ys[0]; v[:, 2] += zs[0]
cav_tm = trimesh.Trimesh(v, f[:, [0, 2, 1]], process=True)
if cav_tm.volume < 0:
    cav_tm.invert()
cav = MF(cav_tm)
cav_tm.export('cavity_v4.stl')
print('cavity', cav.status(), 'vol %.1f cm3' % (cav.volume() / 1000))
cap = outer - cav

# ---- 底座板：按内腔在底座顶面高度的截面再让 CLR
cs_slice = cav.slice(BASE_T + 0.05).offset(-CLR, m3.JoinType.Round)
base = (prism(poly.buffer(-E, quad_segs=32), 0, BASE_T) ^ cs_slice.extrude(BASE_T + 2).translate((0, 0, -1))) \
    - cyl(0, 0, 10.8 / 2, -1, 5)

# ---- 定位销：罩子凸台里 Ø6.4 盲孔深 6；底座 Ø8 立柱顶住凸台，Ø6 销伸进 5.5
k = int(np.ceil(4.5 / G)); yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
Zmin = ndi.minimum_filter(np.where(Zg > 0, Zg, 0), footprint=np.hypot(xx, yy) * G <= 4.5)


def at(A, x, y):
    return A[np.argmin(np.abs(ys - y)), np.argmin(np.abs(xs - x))]


for (px, py) in PINS:
    sock_top = at(Zmin, px, py) - 2.2
    zb = sock_top - 6.0
    cap = cap + (cyl(px, py, 4.5, zb, 40) ^ outer)
    cap = cap - cyl(px, py, 3.2, zb - 1, sock_top)
    base = base + cyl(px, py, 4.0, 0, zb) + cyl(px, py, 3.0, zb - 0.5, zb + 5.5)
    print('pin', (px, py), 'boss bottom %.1f  socket top %.1f  surface min %.1f' % (zb, sock_top, at(Zmin, px, py)))

# ---- 弹片卡扣：底座边缘 14 mm 悬臂舌片 + 0.85 凸点（45° 导入）；罩子内壁对应卡槽
bl = poly.exterior
band = lambda a, b: poly.buffer(-a, quad_segs=32).difference(poly.buffer(-b, quad_segs=32))
for (px, py) in SNAPS:
    d = bl.project(Point(px, py))
    p0 = np.array(bl.interpolate(d).coords[0]); p1 = np.array(bl.interpolate(d + 0.5).coords[0])
    tau = (p1 - p0) / np.linalg.norm(p1 - p0)
    ang = np.degrees(np.arctan2(tau[1], tau[0]))

    def rect(s0, s1, t0=-12, t1=12):
        r = affinity.rotate(box(s0, t0, s1, t1), ang, origin=(0, 0))
        return affinity.translate(r, *p0)

    cut = band(E + 2.0, E + 3.0).intersection(rect(-7.5, 7.5)).union(band(E - 0.5, E + 3.0).intersection(rect(7.5, 8.5)))
    base = base - prism(cut, -1, BASE_T + 1)
    for z0 in np.arange(1.0, 2.3, 0.05):
        out = 0.85 - max(z0 + 0.025 - 1.55, 0) * 1.13
        if out <= 0.02:
            break
        base = base + prism(band(E - out, E + 0.2).intersection(rect(-4.5, 5.5)), z0, z0 + 0.05)
    cap = cap - prism(band(1.3, E + 0.5).intersection(rect(-5.5, 6.5)), 0.9, 2.45)
    print('snap', np.round(p0, 1))

# ---- 波浪透声孔（80%）
cap = cap - prism(slots(), 6.0, 40)

keep = lambda mf: max(mf.decompose(), key=lambda p: p.volume())
cap, base = keep(cap), keep(base)
for name, mf in (('cap', cap), ('base', base)):
    t = TM(mf)
    print(name, 'watertight', t.is_watertight, 'faces', len(t.faces), 'vol cm3 %.1f' % (t.volume / 1000),
          'bounds', np.round(t.bounds, 2).tolist())
    t.export(f'bird_{name}_v4.stl')
I = cap ^ base
print('interference mm3 %.3f' % I.volume())
