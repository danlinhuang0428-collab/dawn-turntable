# 与 v1 build.py 相同的外形场（直壁 4 + 鼓起 18，Q=2）
import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import spsolve
HS, HD, Q = 4.0, 18.0, 2.0
def form_field(G, inside_path='inside.npy'):
    PX = 40/335.1; CX, CY = 577.0, 620.0
    inside = np.load(inside_path).astype(float)
    soft = ndi.gaussian_filter(inside, 2.0)
    xs = np.arange(-60, 60+G, G); ys = np.arange(-65, 65+G, G)
    X, Y = np.meshgrid(xs, ys)
    m = ndi.map_coordinates(soft, [CY - Y/PX, CX + X/PX], order=1, cval=0)
    ins = m > 0.5
    sdf = (ndi.distance_transform_edt(ins) - ndi.distance_transform_edt(~ins)) * G
    d2 = -ndi.gaussian_filter(sdf, 0.48/G)
    idx = -np.ones(ins.shape, int); n = ins.sum(); idx[ins] = np.arange(n)
    iy, ix = np.nonzero(ins)
    rows=[np.arange(n)]; cols=[np.arange(n)]; vals=[np.full(n,4.0)]
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        j = idx[iy+dy, ix+dx]; ok = j>=0
        rows.append(np.arange(n)[ok]); cols.append(j[ok]); vals.append(-np.ones(ok.sum()))
    A = csr_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(n,n))
    u = np.zeros(ins.shape); u[ins] = spsolve(A, np.full(n, G*G))
    s = np.sqrt(u/u.max()); s = ndi.gaussian_filter(s, 0.4/G); s = np.clip(s/s[ins].max(),0,1)
    Z = HS + HD*(1-(1-s)**Q)
    return xs, ys, X, Y, ins, d2, Z
