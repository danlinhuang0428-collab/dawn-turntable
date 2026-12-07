# 光滑外形：样条轮廓 + 贴边三角网 + 有限元 Poisson 充气。
# 没有直壁，从底到顶是一条连续曲线（底边竖直切线，往上圆滑过渡到顶面）。
# 用法：python smooth_form.py out.stl   （需要当前目录里的 inside.npy，由 outline.py 生成）
import numpy as np, triangle, trimesh, sys, os
from scipy.interpolate import splprep, splev
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from skimage import measure
from shapely.geometry import Polygon, LinearRing

HT = float(os.environ.get('HT', '22'))         # 最高点（同原前盒总高）
Q = float(os.environ.get('Q', '2'))            # 平顶程度（同 v1）
P_EXP = float(os.environ.get('PEXP', '0.5'))   # s = (u/umax)^P_EXP；0.5 → 底边竖直切线
PX = 40 / 335.1; CX, CY = 577.0, 620.0         # 参考图灰圆 = Ø40 喇叭


def outline(smooth=float(os.environ.get('SMOOTH', '0.6'))):
    """参考图轮廓 → 闭合五次样条（曲率连续，消掉像素锯齿）"""
    ins = np.load('inside.npy').astype(float)
    c = max(measure.find_contours(ins, 0.5), key=len)
    p = np.c_[(c[:, 1] - CX) * PX, -(c[:, 0] - CY) * PX][::3]
    tck, _ = splprep([p[:, 0], p[:, 1]], s=len(p) * (smooth * PX) ** 2 * 4, per=1, k=5)
    uu = np.linspace(0, 1, 20000, endpoint=False)
    q = np.c_[splev(uu, tck)].T
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([q, q[:1]]), axis=0).T))]
    return tck, uu, L


def sample(tck, uu, L, step):
    n = int(L[-1] / step)
    tgt = np.linspace(0, L[-1], n, endpoint=False)
    return np.c_[splev(np.interp(tgt, L[:-1], uu), tck)].T


def ring_pts(poly, step):
    rings = []
    for g in getattr(poly, 'geoms', [poly]):
        if g.area < 0.5:
            continue
        r = LinearRing(g.exterior.coords)
        n = max(int(r.length / step), 8)
        rings.append(np.array([r.interpolate(d).coords[0] for d in np.linspace(0, r.length, n, endpoint=False)]))
    return rings


def build(step_edge=0.25):
    tck, uu, L = outline()
    B = sample(tck, uu, L, step_edge)
    poly = Polygon(B)
    if not poly.is_valid:
        raise SystemExit('outline self-intersects')
    verts = [B]
    segs = [np.c_[np.arange(len(B)), (np.arange(len(B)) + 1) % len(B)]]
    # 靠边加密几圈点（底边附近曲面变化快），只加点不加约束线段
    for t in (0.015, 0.05, 0.11, 0.2, 0.32, 0.48, 0.7, 0.98, 1.35, 1.8, 2.4, 3.1):
        verts += ring_pts(poly.buffer(-t, quad_segs=32, join_style=1), step_edge * (1 + t * 0.4))
    tri = triangle.triangulate(dict(vertices=np.vstack(verts), segments=np.vstack(segs)), 'pYa0.09')
    return tri['vertices'], tri['triangles'], len(B), poly, B


def poisson(V, T, nb):
    """线性有限元解 -Δu = 1，外轮廓上 u = 0（外轮廓是前 nb 个点）"""
    n = len(V)
    I, J, K = [], [], []
    M = np.zeros(n)
    p0, p1, p2 = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    area = 0.5 * np.abs((p1[:, 0] - p0[:, 0]) * (p2[:, 1] - p0[:, 1]) - (p2[:, 0] - p0[:, 0]) * (p1[:, 1] - p0[:, 1]))
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        e1 = V[T[:, a]] - V[T[:, c]]
        e2 = V[T[:, b]] - V[T[:, c]]
        w = 0.5 * (e1 * e2).sum(1) / np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0])
        I += [T[:, a], T[:, b], T[:, a], T[:, b]]
        J += [T[:, b], T[:, a], T[:, a], T[:, b]]
        K += [-w, -w, w, w]
    for k in range(3):
        np.add.at(M, T[:, k], area / 3)
    A = coo_matrix((np.concatenate(K), (np.concatenate(I), np.concatenate(J))), shape=(n, n)).tocsr()
    free = np.ones(n, bool); free[:nb] = False
    u = np.zeros(n)
    u[free] = spsolve(A[free][:, free], M[free])
    return u


def heights(u):
    s = np.clip(u / u.max(), 0, 1) ** P_EXP
    return HT * (1 - (1 - s) ** Q)


def solid(V, T, Zv):
    n = len(V)
    idx_bot = np.where(Zv <= 1e-9, np.arange(n), n + np.arange(n))   # 外轮廓点上下共用
    m = trimesh.Trimesh(np.vstack([np.c_[V, Zv], np.c_[V, np.zeros(n)]]),
                        np.vstack([T, idx_bot[T][:, ::-1]]), process=True)
    m.remove_unreferenced_vertices()
    if m.volume < 0:
        m.invert()
    return m


if __name__ == '__main__':
    V, T, nb, poly, B = build()
    Zv = heights(poisson(V, T, nb)); Zv[:nb] = 0
    m = solid(V, T, Zv)
    print('verts', len(V), 'tris', len(T), 'watertight', m.is_watertight,
          'vol cm3 %.1f' % (m.volume / 1000), 'bounds', np.round(m.bounds, 2).tolist())
    np.savez('form.npz', V=V, T=T, Z=Zv, nb=nb, B=B)
    m.export(sys.argv[1] if len(sys.argv) > 1 else 'form_smooth.stl')
