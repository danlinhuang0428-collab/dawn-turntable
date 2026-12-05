import numpy as np
from scipy import ndimage as ndi
from skimage import measure
from shapely.geometry import Point
from field import form_field
from waves_reg import slots
G=0.4
xs,ys,X,Y,ins,d2,Z=form_field(G); t=-d2; R=np.hypot(X,Y)
sl=slots()
# 定位销候选
cand=ins&(t>=9)&(R>=24)
pts=np.c_[X[cand],Y[cand]][::7]
ok=[p for p in pts if sl.distance(Point(p))>=7.0]
ok=np.array(ok); A=np.degrees(np.arctan2(ok[:,1],ok[:,0]))
for a0 in range(-180,180,20):
    s=ok[np.abs(((A-a0+180)%360)-180)<10]
    if len(s): 
        r=np.hypot(*s.T); i=np.argmin(r); print('pin', a0, np.round(s[i],1), 'R %.1f'%r[i])
# 卡扣边缘候选：轮廓曲率半径
c=max(measure.find_contours(ins.astype(float),0.5),key=len)
P=np.c_[xs[0]+c[:,1]*G, ys[0]+c[:,0]*G]
P=ndi.gaussian_filter1d(P,8,axis=0,mode='wrap')
d1=np.gradient(P,axis=0); dd=np.gradient(d1,axis=0)
k=np.abs(d1[:,0]*dd[:,1]-d1[:,1]*dd[:,0])/np.linalg.norm(d1,axis=1)**3
kr=ndi.maximum_filter1d(k,int(9/G),mode='wrap')   # ±9 mm 内最大曲率
Aa=np.degrees(np.arctan2(P[:,1],P[:,0]))
for a0 in range(-180,180,20):
    m=(np.abs(((Aa-a0+180)%360)-180)<10)
    if m.any():
        i=np.where(m)[0][np.argmin(kr[m])]; print('edge',a0,np.round(P[i],1),'Rcurv %.0f'%(1/kr[i]))
