import numpy as np
S=np.load('strokes.npy',allow_pickle=True)
K=0.0903
def mm(p): return np.c_[-50.8+(p[:,0]-62)*K, 51.4-(p[:,1]-49)*K]
res=[]
for s in S:
    P=mm(s['pts'].astype(float)); c=P.mean(0); Q=P-c
    w,v=np.linalg.eigh(Q.T@Q); a=v[:,1]; 
    if a[1]<0: a=-a
    b=np.array([-a[1],a[0]])
    u=Q@a; h=Q@b
    o=np.argsort(u); u,h=u[o],h[o]
    # 平滑后数极值
    bins=np.linspace(u.min(),u.max(),40); hm=np.array([h[(u>=bins[i])&(u<bins[i+1])].mean() if ((u>=bins[i])&(u<bins[i+1])).any() else np.nan for i in range(39)])
    hm=np.nan_to_num(hm,nan=np.nanmean(hm))
    ext=sum(1 for i in range(1,38) if (hm[i]-hm[i-1])*(hm[i+1]-hm[i])<0)
    ang=np.degrees(np.arctan2(a[1],a[0]))
    res.append((c,ang,u.max()-u.min(),h.max()-h.min(),ext))
    print('center (%.1f,%.1f) angle %.0f len %.1f amp(pp) %.1f extrema %d'%(c[0],c[1],ang,u.max()-u.min(),h.max()-h.min(),ext))
