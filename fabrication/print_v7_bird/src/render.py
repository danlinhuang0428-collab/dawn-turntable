import sys, numpy as np, trimesh, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
m=trimesh.load(sys.argv[1]); m=m.simplify_quadric_decimation(face_count=60000) if hasattr(m,'simplify_quadric_decimation') else m
fig=plt.figure(figsize=(16,6))
L=np.array([0.4,0.5,0.8]); L/=np.linalg.norm(L)
for i,(el,az) in enumerate([(90,-90),(35,-60),(5,-90)]):
    ax=fig.add_subplot(1,3,i+1,projection='3d')
    tri=m.vertices[m.faces]; sh=np.clip(m.face_normals@L,0,1)*0.75+0.25
    pc=Poly3DCollection(tri,facecolors=np.c_[sh*0.95,sh*0.93,sh*0.88],edgecolor='none'); ax.add_collection3d(pc)
    ax.set_xlim(-55,55);ax.set_ylim(-58,52);ax.set_zlim(-30,80); ax.set_box_aspect((110,110,110)); ax.view_init(el,az); ax.axis('off')
plt.tight_layout(); plt.savefig(sys.argv[2],dpi=80)
