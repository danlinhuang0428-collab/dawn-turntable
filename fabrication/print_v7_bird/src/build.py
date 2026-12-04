import numpy as np, sys, trimesh
from scipy import ndimage as ndi
from scipy.sparse import diags, csr_matrix
from scipy.sparse.linalg import spsolve
from skimage import measure
HS, HD, Q = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3])   # 直壁高, 鼓起高, 平顶程度
out = sys.argv[4]
PX = 40/335.1; CX, CY = 577.0, 620.0          # 灰圆 = Ø40 喇叭
inside = np.load('inside.npy').astype(float)
G = float(__import__("os").environ.get("G","0.25"))                                        # mm 网格
soft = ndi.gaussian_filter(inside, 2.0)         # 轮廓去锯齿
# 采样到 mm 网格：模型 x 右, y 上
xs = np.arange(-60, 60+G, G); ys = np.arange(-65, 65+G, G)
X, Y = np.meshgrid(xs, ys)                      # [iy, ix]
r = CY - Y/PX; c = CX + X/PX
m = ndi.map_coordinates(soft, [r, c], order=1, cval=0)
ins = m > 0.5
sdf = (ndi.distance_transform_edt(ins) - ndi.distance_transform_edt(~ins)) * G   # +inside
# 用平滑场在 0 附近修正亚像素位置
d2 = -ndi.gaussian_filter(sdf, 1.2) # <0 inside
# Poisson 充气：∇²u = -1, u=0 on boundary
idx = -np.ones(ins.shape, int); n = ins.sum(); idx[ins] = np.arange(n)
iy, ix = np.nonzero(ins)
rows=[np.arange(n)]; cols=[np.arange(n)]; vals=[np.full(n,4.0)]
for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
    j = idx[iy+dy, ix+dx]; ok = j>=0
    rows.append(np.arange(n)[ok]); cols.append(j[ok]); vals.append(-np.ones(ok.sum()))
A = csr_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(n,n))
u = np.zeros(ins.shape); u[ins] = spsolve(A, np.full(n, G*G))
s = np.sqrt(u/u.max())
s = ndi.gaussian_filter(s, 1.0)
s = np.clip(s/ s[ins].max(),0,1)
Z = HS + HD*(1-(1-s)**Q)
# 报告
R = np.hypot(X,Y)
print('bbox mm', X[ins].min(),X[ins].max(),Y[ins].min(),Y[ins].max())
print('Zmax %.1f at (%.1f,%.1f)'%(Z[ins].max(), X[ins][Z[ins].argmax()], Y[ins][Z[ins].argmax()]))
ring = ins & (np.abs(R-20)<0.3); print('Z on speaker rim R20: min %.1f max %.1f'%(Z[ring].min(),Z[ring].max()))
cen = ins & (R<1); print('Z at center %.1f'%Z[cen].mean())
print('max radius from center %.1f'%R[ins].max())
np.savez('field.npz', X=X, Y=Y, Z=Z, ins=ins)
# 3D 隐式
zs = np.arange(-1, Z.max()+1.5, G)
F = np.empty((len(ys), len(xs), len(zs)), np.float32)
for k,z in enumerate(zs):
    F[:,:,k] = np.maximum(np.maximum(d2, z - Z), 0.1 - z)
v, f, nrm, _ = measure.marching_cubes(F, 0, spacing=(G,G,G))
v = v[:, [1,0,2]]; v[:,0]+=xs[0]; v[:,1]+=ys[0]; v[:,2]+=zs[0]
f = f[:, [0,2,1]]
mesh = trimesh.Trimesh(v, f, process=True)
print("pre", np.round(mesh.bounds,1).tolist())
if len(sys.argv)>5: trimesh.smoothing.filter_taubin(mesh, iterations=int(sys.argv[5]))
mesh.apply_translation([0,0,-0.1]); mesh.update_faces(mesh.nondegenerate_faces()); mesh.merge_vertices()
if mesh.volume < 0: mesh.invert()
print('watertight', mesh.is_watertight, 'faces', len(mesh.faces), 'vol cm3 %.1f'%(mesh.volume/1000), 'extents', np.round(mesh.extents,1))
mesh.export(out)
