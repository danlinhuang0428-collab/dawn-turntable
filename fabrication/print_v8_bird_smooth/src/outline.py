import numpy as np
from PIL import Image
from scipy import ndimage as ndi
im=np.asarray(Image.open('bird.jpg').convert('L')).astype(float)
print(im.shape, np.percentile(im,[1,5,50]))
line=im<150
gray=(im>200)&(im<230)
# grey circle
ys,xs=np.nonzero(gray); 
lab,n=ndi.label(gray); sizes=ndi.sum(gray,lab,range(1,n+1)); k=np.argmax(sizes)+1
ys,xs=np.nonzero(lab==k)
print('circle bbox x',xs.min(),xs.max(),'y',ys.min(),ys.max(),'area d',2*np.sqrt(len(xs)/np.pi))
# bird
lineD=ndi.binary_dilation(line,iterations=1)
lab,n=ndi.label(~lineD); outside=lab==lab[0,0]
inside=~outside
inside=ndi.binary_fill_holes(inside)
ys,xs=np.nonzero(inside); print('bird bbox x',xs.min(),xs.max(),'y',ys.min(),ys.max())
np.save('inside.npy',inside)
