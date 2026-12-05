import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize
im=np.asarray(Image.open('user_waves.png').convert('L')).astype(float)
line=im<120
lab,n=ndi.label(~ndi.binary_dilation(line)); out=lab==lab[0,0]; ins=~out
print('ins frac',ins.mean())
g=(im>150)&(im<228)
g&=~ndi.binary_dilation(line,iterations=3)
lab,n=ndi.label(g); s=ndi.sum(g,lab,range(1,n+1)); keep=[i+1 for i in range(n) if s[i]>300]
print(n,len(keep),sorted(s[s>300].astype(int)))
strokes=[]
for k in keep:
    m=lab==k; sk=skeletonize(m); ys,xs=np.nonzero(sk)
    strokes.append(dict(cx=xs.mean(),cy=ys.mean(),pts=np.c_[xs,ys],w=m.sum()/max(sk.sum(),1)))
    print('stroke c=(%.0f,%.0f) bbox x %d-%d y %d-%d skel %d width %.1f'%(xs.mean(),ys.mean(),xs.min(),xs.max(),ys.min(),ys.max(),sk.sum(),m.sum()/sk.sum()))
np.save('strokes.npy',np.array(strokes,dtype=object),allow_pickle=True)
